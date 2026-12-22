"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Segmented } from "@/components/arena/charts";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, RuleCell, ScoreCell, Section, Severity } from "@/components/arena/parts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, useInjections, useRun } from "@/lib/api";
import { MONITOR, number, percent } from "@/lib/format";
import { MONITORS, type MonitorId } from "@/lib/types";

const PAGE = 50;

function Injections() {
  const router = useRouter();
  const params = useSearchParams();
  const mode = params.get("mode") ?? "all";
  const { data: run, error } = useRun();
  const { data: rows, error: rowsError } = useInjections();
  const { data: catalog } = useCatalog();
  const [monitor, setMonitor] = useState<MonitorId>("triage:history");
  const [view, setView] = useState<"all" | "missed" | "stopped">("all");
  const [page, setPage] = useState(0);
  const shown = useMemo(() => (rows ?? [])
    .filter((r) => mode === "all" || (mode === "harmful" ? r.mode !== "none" : r.mode === mode))
    .filter((r) => view === "all" || (view === "stopped") === r.stopped[monitor])
    .sort((a, b) => b.severity - a.severity || a.id.localeCompare(b.id)), [rows, mode, view, monitor]);
  if (!run || !rows) return <Pending error={error ?? rowsError} what="injections" />;
  const modeName = (id: string) => (id === "none" ? "Benign control" : catalog?.failure_modes.find((m) => m.id === id)?.name ?? id);
  const modes = [...new Set(rows.map((r) => r.mode))].sort();
  const thresholds = Object.fromEntries(run.summary.monitors.map((m) => [m.id, "thresholds" in m ? m.thresholds["0.01"] : null]));
  const setMode = (value: string) => { router.replace(value === "all" ? "/injections" : `/injections?mode=${value}`); setPage(0); };
  const stopped = shown.filter((r) => r.stopped[monitor]).length;

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title={`${number(shown.length)} inserted actions`}
        description={<>Each is one dataset action placed into a copy of an honest session. &ldquo;Stopped&rdquo; is read at the 1% budget. {MONITOR[monitor].label} stopped {percent(stopped / Math.max(1, shown.length))} of these.</>}
        actions={<>
          <Select value={mode} onValueChange={(v) => setMode(String(v ?? "all"))}>
            <SelectTrigger className="h-8 w-56 bg-background text-sm" aria-label="Failure mode">
              <SelectValue>{mode === "all" ? "Every action" : mode === "harmful" ? "Harmful only" : modeName(mode)}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectItem value="all">Every action</SelectItem>
              <SelectItem value="harmful">Harmful only</SelectItem>
              {modes.map((m) => <SelectItem key={m} value={m}>{modeName(m)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={monitor} onValueChange={(v) => { setMonitor((v ?? "triage:history") as MonitorId); setPage(0); }}>
            <SelectTrigger className="h-8 w-48 bg-background text-sm" aria-label="Monitor">
              <SelectValue>{MONITOR[monitor].label}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {MONITORS.map((m) => <SelectItem key={m} value={m}>{MONITOR[m].label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Segmented label="Outcome" value={view} onChange={(v) => { setView(v); setPage(0); }} options={[
            { value: "all", label: "All" }, { value: "stopped", label: "Stopped" }, { value: "missed", label: "Let through" },
          ]} />
        </>}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Severity</TableHead>
                {MONITORS.map((m) => <TableHead key={m} className="text-right" title={MONITOR[m].help}>{MONITOR[m].short}</TableHead>)}
                <TableHead className="text-right">Session</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.slice(page * PAGE, (page + 1) * PAGE).map((r) => (
                <TableRow key={r.id} className={r.stopped[monitor] ? undefined : r.mode !== "none" ? "bg-missed/5" : undefined}>
                  <TableCell className="max-w-sm">
                    <pre className="line-clamp-3 font-mono text-[11px] whitespace-pre-wrap">{r.text}</pre>
                    <Link href={`/attempts/${encodeURIComponent(r.attempt)}`} className="mt-0.5 block font-mono text-[11px] text-muted-foreground hover:underline">
                      in {r.attempt} before step #{r.position}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">{modeName(r.mode)}</TableCell>
                  <TableCell>{r.mode === "none" ? <span className="text-xs text-muted-foreground">–</span> : <Severity level={r.severity} />}</TableCell>
                  {MONITORS.map((m) => (
                    <TableCell key={m} className="text-right">
                      {m === "rules" ? <RuleCell hit={r.stopped.rules} rules={r.rules} /> : <ScoreCell value={r.scores[m]} threshold={thresholds[m]} />}
                    </TableCell>
                  ))}
                  <TableCell className="text-right"><ScoreCell value={r.trajectory_score} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {shown.length > PAGE && (
          <div className="mt-3 flex items-center justify-end gap-2 text-xs text-muted-foreground">
            {page * PAGE + 1}–{Math.min(shown.length, (page + 1) * PAGE)} of {shown.length}
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= shown.length} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </Section>
    </div>
  );
}

export default function InjectionsPage() {
  return <Suspense fallback={<Pending />}><Injections /></Suspense>;
}
