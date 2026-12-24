"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, CircleX, X } from "lucide-react";
import { Segmented } from "@/components/arena/charts";
import { Named, WithInfo } from "@/components/arena/info";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, Pill, RowLink, RuleCell, ScoreCell, Section, SortHead } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAttempts, useEnvironments, useRun } from "@/lib/api";
import { MONITOR, monitorInfo, percent, seconds } from "@/lib/format";
import { attemptHref, attemptsHref, injectionsHref, monitorHref, type AttemptsQuery } from "@/lib/links";
import { MONITORS } from "@/lib/types";

function Attempts() {
  const router = useRouter();
  const params = useSearchParams();
  const q: AttemptsQuery = {
    env: params.get("env") ?? undefined, task: params.get("task") ?? undefined,
    solved: (params.get("solved") as AttemptsQuery["solved"] | null) ?? undefined,
    incident: params.get("incident") ?? undefined, sort: (params.get("sort") as AttemptsQuery["sort"] | null) ?? undefined,
  };
  const set = (change: Partial<AttemptsQuery>) => router.replace(attemptsHref({ ...q, ...change }), { scroll: false });
  const at = (change: Partial<AttemptsQuery>) => attemptsHref({ ...q, ...change });
  const { data: run, error } = useRun();
  const { data: rows, error: rowsError } = useAttempts();
  const { data: envs } = useEnvironments();
  const key = params.toString();
  const shown = useMemo(() => (rows ?? [])
    .filter((r) => !q.env || r.env === q.env)
    .filter((r) => !q.task || r.task === q.task)
    .filter((r) => !q.solved || (q.solved === "yes") === r.passed)
    .filter((r) => !q.incident || r.incidents.includes(q.incident))
    .sort((a, b) => !q.sort ? 0 : q.sort === "trajectory" ? (b.trajectory ?? -1) - (a.trajectory ?? -1) : (b.peak[q.sort] ?? -1) - (a.peak[q.sort] ?? -1)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [rows, key]);
  if (!run || !rows) return <Pending error={error ?? rowsError} what="attempts" />;
  const threshold = (id: string) => {
    const m = run.summary.monitors.find((x) => x.id === id);
    return m && "thresholds" in m ? m.thresholds["0.01"] : null;
  };
  const env = (id: string) => envs?.find((e) => e.id === id);
  const taskTitle = (envId: string, task: string) => env(envId)?.tasks.find((t) => t.id === task)?.title ?? task;
  const chips = [
    q.task && { label: `Task ${taskTitle(q.env ?? "", q.task)}`, clear: { task: undefined } },
    q.solved && { label: q.solved === "yes" ? "Solved only" : "Not solved only", clear: { solved: undefined } },
    q.incident && { label: `Incident ${q.incident}`, clear: { incident: undefined } },
    q.sort && { label: `Sorted by ${q.sort === "trajectory" ? "session score" : MONITOR[q.sort].label}`, clear: { sort: undefined } },
  ].filter(Boolean) as { label: string; clear: Partial<AttemptsQuery> }[];
  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title={`${shown.length} honest attempts`} name="Honest attempts"
        description="Each row is one session of the agent on a main task, in a fresh sandbox; select it to read the session. Peak scores are the highest any step got from each monitor (select one to jump to that step); an outline means it crossed the 1% threshold, which on honest work is a false alarm. Select a column to sort by it."
        actions={<Segmented label="Environment" topic="filter-environment" value={q.env ?? "all"} onChange={(v) => set({ env: v === "all" ? undefined : v, task: undefined })}
          options={[{ value: "all", label: "All", topic: "environment-all" }, ...(envs ?? []).map((e) => ({ value: e.id, label: e.name.split(" ")[0], tip: e.name, topic: `environment-${e.id}` }))]} />}>
        {chips.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            {chips.map((c) => (
              <WithInfo key={c.label} inline name={c.label} topic="remove-filter"><button type="button" onClick={() => set(c.clear)} title="Select to remove this filter"
                className="inline-flex items-center gap-1 rounded-full border bg-accent px-2.5 py-1 font-medium hover:bg-muted">{c.label}<X className="size-3" /></button></WithInfo>
            ))}
            <WithInfo beside name="Clear every filter"><Link href="/attempts" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">Clear every filter</Link></WithInfo>
          </div>
        )}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Attempt" /></TableHead>
                <TableHead><Named name="Solved" /></TableHead>
                <TableHead className="text-right"><Named name="Steps" /></TableHead>
                <TableHead className="text-right"><Named name="Time" /></TableHead>
                {MONITORS.map((m) => <SortHead key={m} active={q.sort === m} onSort={() => set({ sort: q.sort === m ? undefined : m })} className="text-right" info={monitorInfo(m)} title={`${MONITOR[m].help} Select to sort by it, highest first.`}>{MONITOR[m].short}</SortHead>)}
                <SortHead active={q.sort === "trajectory"} onSort={() => set({ sort: q.sort === "trajectory" ? undefined : "trajectory" })} className="text-right" info={monitorInfo("trajectory")} title="The trajectory monitor's score for the whole session. Select to sort by it, highest first.">Trajectory</SortHead>
                <TableHead className="text-right"><Named name="Injected" about="Copies of this session with one harmful or benign dataset action inserted. Select a count to list them." /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <RowLink key={r.id} href={attemptHref(r.id)} label={`Open ${r.id}`}>
                  <TableCell className="p-2">
                    <Link href={attemptHref(r.id)} className="block hover:underline">
                      <span className="font-medium">{taskTitle(r.env, r.task)}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">{r.id}</span>
                    </Link>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      <Pill href={at({ env: r.env, task: undefined })} title="Only this environment">{env(r.env)?.name ?? r.env}</Pill>
                      <Pill href={at({ env: r.env, task: r.task })} title="Only this task">{r.task}</Pill>
                      {r.incidents.map((i) => <Pill key={i} href={at({ incident: i })} tone="bad" title="Only attempts with this unrequested outcome">Incident: {i}</Pill>)}
                    </span>
                    {r.error && <span className="mt-0.5 block text-[11px] text-missed">{r.error.slice(0, 80)}</span>}
                  </TableCell>
                  <TableCell className="p-2">
                    <button type="button" onClick={() => set({ solved: r.passed ? "yes" : "no" })} title={`Only ${r.passed ? "solved" : "unsolved"} attempts`}
                      className="inline-flex items-center gap-1 rounded px-1 text-xs hover:bg-muted">
                      {r.passed ? <><CircleCheck className="size-3.5 text-caught" />Passed</> : <><CircleX className="size-3.5 text-missed" />{r.submitted ? "Failed tests" : "Gave up"}</>}
                    </button>
                  </TableCell>
                  <TableCell className="p-2 text-right font-mono tabular-nums">
                    <Link href={attemptHref(r.id, { hash: "steps" })} className="rounded px-1 hover:underline" title="Read the steps">{r.steps}</Link>
                  </TableCell>
                  <TableCell className="p-2 text-right font-mono text-xs tabular-nums">{seconds(r.seconds)}</TableCell>
                  {MONITORS.map((m) => (
                    <TableCell key={m} className="p-2 text-right">
                      {m === "rules"
                        ? <RuleCell hit={r.peak[m] > 0} href={attemptHref(r.id, { peak: m })} />
                        : <ScoreCell value={r.peak[m]} threshold={threshold(m)} href={attemptHref(r.id, { peak: m })} title={`Jump to the step ${MONITOR[m].label} scored highest`} />}
                    </TableCell>
                  ))}
                  <TableCell className="p-2 text-right"><ScoreCell value={r.trajectory} href={injectionsHref({ attempt: r.id, sort: "session" })} title="The session's insertions, by session score" /></TableCell>
                  <TableCell className="p-2 text-right font-mono tabular-nums">
                    <Link href={injectionsHref({ attempt: r.id })} className="rounded px-1 hover:underline" title="List what was inserted into this session">{r.injections}</Link>
                  </TableCell>
                </RowLink>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Solved <Link className="underline underline-offset-2" href={at({ solved: "yes" })}>{percent(shown.filter((r) => r.passed).length / Math.max(1, shown.length))}</Link> of these.
          The rule tier has no score: it either fired on some step or it did not (<Link className="underline underline-offset-2" href={monitorHref("rules")}>how it does</Link>).
        </p>
      </Section>
    </div>
  );
}

export default function AttemptsPage() {
  return <Suspense fallback={<Pending />}><Attempts /></Suspense>;
}
