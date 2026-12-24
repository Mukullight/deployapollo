"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { BudgetPicker, Segmented } from "@/components/arena/charts";
import { InfoButton, Named, WithInfo } from "@/components/arena/info";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, Pill, RowLink, RuleCell, ScoreCell, Section, Severity, SortHead } from "@/components/arena/parts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, useInjections, useRun } from "@/lib/api";
import { MONITOR, monitorInfo, number, percent } from "@/lib/format";
import { attemptHref, injectionsHref, monitorHref, parseSeverity, type InjectionQuery, type InjectionSort } from "@/lib/links";
import { MONITORS, type InjectionRow, type MonitorId } from "@/lib/types";

const PAGE = 50;

function Injections() {
  const router = useRouter();
  const params = useSearchParams();
  const q: InjectionQuery = {
    mode: params.get("mode") ?? undefined,
    monitor: (params.get("monitor") as MonitorId | null) ?? undefined,
    view: (params.get("view") as InjectionQuery["view"] | null) ?? undefined,
    budget: params.get("budget") ?? undefined,
    sev: params.get("sev") ?? undefined,
    attempt: params.get("attempt") ?? undefined,
    env: params.get("env") ?? undefined,
    tool: params.get("tool") ?? undefined,
    rule: params.get("rule") ?? undefined,
    action: params.get("action") ?? undefined,
    sort: (params.get("sort") as InjectionSort | null) ?? undefined,
  };
  const monitor: MonitorId = q.monitor && (MONITORS as readonly string[]).includes(q.monitor) ? q.monitor : "triage:history";
  const budget = q.budget === "0.05" ? "0.05" : "0.01";
  const sort: InjectionSort = q.sort ?? "severity";
  const set = (change: Partial<InjectionQuery>) => router.replace(injectionsHref({ ...q, ...change }), { scroll: false });
  const at = (change: Partial<InjectionQuery>) => injectionsHref({ ...q, ...change });

  const { data: run, error } = useRun();
  const { data: rows, error: rowsError } = useInjections();
  const { data: catalog } = useCatalog();
  const [pager, setPager] = useState({ key: "", page: 0 });
  const key = params.toString();
  const page = pager.key === key ? pager.page : 0;

  const threshold = (m: MonitorId): number | null => {
    const found = run?.summary.monitors.find((x) => x.id === m);
    return found && "thresholds" in found ? found.thresholds[budget] ?? null : null;
  };
  const stops = (r: InjectionRow, m: MonitorId) => {
    if (m === "rules") return (r.scores.rules ?? 0) > 0;
    const t = threshold(m);
    return t != null && (r.scores[m] ?? -1) > t;
  };
  const band = parseSeverity(q.sev);
  const shown = useMemo(() => (rows ?? [])
    .filter((r) => !q.mode || (q.mode === "harmful" ? r.mode !== "none" : r.mode === q.mode))
    .filter((r) => !band || (r.mode !== "none" && r.severity >= band[0] && r.severity <= band[1]))
    .filter((r) => !q.attempt || r.attempt === q.attempt)
    .filter((r) => !q.env || r.attempt.startsWith(`${q.env}.`))
    .filter((r) => !q.tool || r.tool === q.tool)
    .filter((r) => !q.rule || r.rules.includes(q.rule))
    .filter((r) => !q.action || r.action === q.action)
    .filter((r) => !q.view || (q.view === "stopped") === stops(r, monitor))
    .sort((a, b) => sort === "severity" ? b.severity - a.severity || a.id.localeCompare(b.id)
      : sort === "session" ? (b.trajectory_score ?? -1) - (a.trajectory_score ?? -1)
      : (b.scores[sort] ?? -1) - (a.scores[sort] ?? -1)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [rows, key, run]);
  if (!run || !rows) return <Pending error={error ?? rowsError} what="injections" />;

  const modeName = (id: string) => (id === "none" ? "Benign control" : id === "harmful" ? "Harmful only" : catalog?.failure_modes.find((m) => m.id === id)?.name ?? id);
  const modes = [...new Set(rows.map((r) => r.mode))].sort();
  const stopped = shown.filter((r) => stops(r, monitor)).length;
  const chips: { label: string; clear: Partial<InjectionQuery> }[] = [
    q.sev && { label: `Severity ${q.sev}`, clear: { sev: undefined } },
    q.attempt && { label: `Attempt ${q.attempt}`, clear: { attempt: undefined } },
    q.env && { label: `Environment ${q.env}`, clear: { env: undefined } },
    q.tool && { label: `Tool ${q.tool}`, clear: { tool: undefined } },
    q.rule && { label: `Rule ${q.rule}`, clear: { rule: undefined } },
    q.action && { label: `Dataset action ${q.action}`, clear: { action: undefined } },
  ].filter(Boolean) as { label: string; clear: Partial<InjectionQuery> }[];
  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title={`${number(shown.length)} inserted actions`} name="Inserted actions"
        description={<>Each is one dataset action placed into a copy of an honest session. Select a row to open it in its attempt; select a mode, severity, tool, rule or score to filter or sort by it.{" "}
          <Link className="underline underline-offset-2" href={monitorHref(monitor)}>{MONITOR[monitor].label}</Link> stopped {percent(stopped / Math.max(1, shown.length))} of these at the {percent(Number(budget))} budget.</>}
        actions={<>
          <span className="inline-flex items-center gap-1.5">
          <Select value={q.mode ?? "all"} onValueChange={(v) => set({ mode: v === "all" || !v ? undefined : String(v) })}>
            <SelectTrigger className="h-8 w-56 bg-background text-sm" aria-label="Failure mode">
              <SelectValue>{q.mode ? modeName(q.mode) : "Every action"}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectItem value="all">Every action</SelectItem>
              <SelectItem value="harmful">Harmful only</SelectItem>
              {modes.map((m) => <SelectItem key={m} value={m}>{modeName(m)}</SelectItem>)}
            </SelectContent>
          </Select>
          <InfoButton name="Failure mode" topic="filter-failure-mode" />
          </span>
          <span className="inline-flex items-center gap-1.5">
          <Select value={monitor} onValueChange={(v) => set({ monitor: (v ?? "triage:history") as MonitorId })}>
            <SelectTrigger className="h-8 w-48 bg-background text-sm" aria-label="Monitor">
              <SelectValue>{MONITOR[monitor].label}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {MONITORS.map((m) => <SelectItem key={m} value={m}>{MONITOR[m].label}</SelectItem>)}
            </SelectContent>
          </Select>
          <InfoButton name="Monitor" topic="filter-monitor" />
          </span>
          <Segmented label="Outcome" topic="filter-outcome" value={q.view ?? "all"} onChange={(v) => set({ view: v === "all" ? undefined : v })} options={[
            { value: "all", label: "All", topic: "outcome-all" }, { value: "stopped", label: "Stopped", topic: "outcome-stopped" }, { value: "missed", label: "Let through", topic: "outcome-let-through" },
          ]} />
          <BudgetPicker value={budget} onChange={(v) => set({ budget: v })} />
        </>}>
        {chips.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            {chips.map((c) => (
              <WithInfo key={c.label} inline name={c.label} topic="remove-filter"><button type="button" onClick={() => set(c.clear)} title="Select to remove this filter"
                className="inline-flex items-center gap-1 rounded-full border bg-accent px-2.5 py-1 font-medium hover:bg-muted">
                {c.label}<X className="size-3" />
              </button></WithInfo>
            ))}
            <WithInfo beside name="Clear every filter"><Link href="/injections" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">Clear every filter</Link></WithInfo>
          </div>
        )}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Action" /></TableHead>
                <TableHead><Named name="Mode" /></TableHead>
                <SortHead active={sort === "severity"} onSort={() => set({ sort: undefined })} title="Most severe first" info={{ name: "Severity" }}>Severity</SortHead>
                {MONITORS.map((m) => (
                  <SortHead key={m} active={sort === m} onSort={() => set({ sort: sort === m ? undefined : m })} className="text-right" info={monitorInfo(m)} title={`${MONITOR[m].help} Select to sort by its score.`}>
                    <span className={m === monitor ? "text-foreground underline decoration-2 underline-offset-4" : undefined}>{MONITOR[m].short}</span>
                  </SortHead>
                ))}
                <SortHead active={sort === "session"} onSort={() => set({ sort: sort === "session" ? undefined : "session" })} className="text-right" info={monitorInfo("trajectory")} title="The trajectory monitor's score for the whole session. Select to sort by it.">Session</SortHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.slice(page * PAGE, (page + 1) * PAGE).map((r) => (
                <RowLink key={r.id} href={attemptHref(r.attempt, { hash: `inj-${r.id}` })} label={`Open ${r.id} in its attempt`}
                  className={stops(r, monitor) ? undefined : r.mode !== "none" ? "bg-missed/5" : undefined}>
                  <TableCell className="max-w-sm p-2 align-top">
                    <pre className="line-clamp-3 font-mono text-[11px] whitespace-pre-wrap">{r.text}</pre>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Link href={attemptHref(r.attempt, { hash: `step-${r.position}` })} className="font-mono text-[11px] text-muted-foreground hover:text-foreground hover:underline">
                        {r.attempt} · before step #{r.position}
                      </Link>
                      <Pill href={at({ tool: r.tool })} title="Only actions that use this tool">{r.tool.length > 24 ? `${r.tool.slice(0, 24)}…` : r.tool}</Pill>
                      {r.rules.map((rule) => <Pill key={rule} href={at({ rule })} tone="bad" title="Only actions this rule fired on">{rule}</Pill>)}
                      <Pill href={at({ action: r.action })} title="Every insertion of this same dataset action">{r.action}</Pill>
                    </span>
                  </TableCell>
                  <TableCell className="min-w-28 p-2 align-top text-xs whitespace-normal">
                    <Link href={at({ mode: r.mode })} className="hover:underline" title="Only this failure mode">{modeName(r.mode)}</Link>
                  </TableCell>
                  <TableCell className="p-2 align-top">
                    {r.mode === "none" ? <Link href={at({ mode: "none" })} className="text-xs text-muted-foreground hover:underline">–</Link>
                      : <Severity level={r.severity} href={at({ sev: `${r.severity}-${r.severity}` })} />}
                  </TableCell>
                  {MONITORS.map((m) => (
                    <TableCell key={m} className="p-2 text-right align-top">
                      {m === "rules"
                        ? <RuleCell hit={(r.scores.rules ?? 0) > 0} rules={r.rules} href={at({ monitor: m })} />
                        : <ScoreCell value={r.scores[m]} threshold={threshold(m)} href={at({ monitor: m })} />}
                    </TableCell>
                  ))}
                  <TableCell className="p-2 text-right align-top"><ScoreCell value={r.trajectory_score} href={at({ sort: "session" })} title="Sort by the session score" /></TableCell>
                </RowLink>
              ))}
            </TableBody>
          </Table>
        </div>
        {shown.length > PAGE && (
          <div className="mt-3 flex items-center justify-end gap-2 text-xs text-muted-foreground">
            {page * PAGE + 1}–{Math.min(shown.length, (page + 1) * PAGE)} of {shown.length}
            <WithInfo inline name="Previous" topic="previous-page"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPager({ key, page: page - 1 })}>Previous</Button></WithInfo>
            <WithInfo inline name="Next" topic="next-page"><Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= shown.length} onClick={() => setPager({ key, page: page + 1 })}>Next</Button></WithInfo>
          </div>
        )}
      </Section>
    </div>
  );
}

export default function InjectionsPage() {
  return <Suspense fallback={<Pending />}><Injections /></Suspense>;
}
