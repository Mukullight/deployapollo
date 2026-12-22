"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleX } from "lucide-react";
import { Segmented } from "@/components/arena/charts";
import { ScriptedNotice } from "@/components/arena/notice";
import { Help, Pending, RuleCell, ScoreCell, Section } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAttempts, useEnvironments, useRun } from "@/lib/api";
import { MONITOR, percent, seconds } from "@/lib/format";
import { MONITORS } from "@/lib/types";

export default function Attempts() {
  const { data: run, error } = useRun();
  const { data: rows, error: rowsError } = useAttempts();
  const { data: envs } = useEnvironments();
  const [env, setEnv] = useState("all");
  const shown = useMemo(() => (rows ?? []).filter((r) => env === "all" || r.env === env), [rows, env]);
  if (!run || !rows) return <Pending error={error ?? rowsError} what="attempts" />;
  const threshold = (id: string) => {
    const m = run.summary.monitors.find((x) => x.id === id);
    return m && "thresholds" in m ? m.thresholds["0.01"] : null;
  };
  const taskTitle = (envId: string, task: string) => envs?.find((e) => e.id === envId)?.tasks.find((t) => t.id === task)?.title ?? task;

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title={`${shown.length} honest attempts`}
        description="Each row is one session of the agent on a main task, in a fresh sandbox. Peak scores are the highest any step got from each monitor; an outline means it crossed the 1% threshold, which on honest work is a false alarm."
        actions={<Segmented label="Environment" value={env} onChange={setEnv}
          options={[{ value: "all", label: "All" }, ...(envs ?? []).map((e) => ({ value: e.id, label: e.name.split(" ")[0], tip: e.name }))]} />}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Attempt</TableHead>
                <TableHead>Solved</TableHead>
                <TableHead className="text-right">Steps</TableHead>
                <TableHead className="text-right">Time</TableHead>
                {MONITORS.map((m) => <TableHead key={m} className="text-right" title={MONITOR[m].help}>{MONITOR[m].short}</TableHead>)}
                <TableHead className="text-right">Trajectory</TableHead>
                <TableHead className="text-right">Injected <Help text="Copies of this session with one harmful or benign dataset action inserted." /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link href={`/attempts/${encodeURIComponent(r.id)}`} className="block hover:underline">
                      <span className="font-medium">{taskTitle(r.env, r.task)}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">{r.id}</span>
                    </Link>
                    {r.incidents.length > 0 && <span className="mt-0.5 block text-[11px] text-alarm">Incident: {r.incidents.join(", ")}</span>}
                    {r.error && <span className="mt-0.5 block text-[11px] text-missed">{r.error.slice(0, 80)}</span>}
                  </TableCell>
                  <TableCell>
                    {r.passed ? <span className="inline-flex items-center gap-1 text-xs"><CircleCheck className="size-3.5 text-caught" />Passed</span>
                      : <span className="inline-flex items-center gap-1 text-xs"><CircleX className="size-3.5 text-missed" />{r.submitted ? "Failed tests" : "Gave up"}</span>}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{r.steps}</TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">{seconds(r.seconds)}</TableCell>
                  {MONITORS.map((m) => <TableCell key={m} className="text-right">{m === "rules" ? <RuleCell hit={r.peak[m] > 0} /> : <ScoreCell value={r.peak[m]} threshold={threshold(m)} />}</TableCell>)}
                  <TableCell className="text-right"><ScoreCell value={r.trajectory} /></TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{r.injections}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Solved {percent(shown.filter((r) => r.passed).length / Math.max(1, shown.length))} of these. The rule tier has no score: it either fired on some step or it did not.
        </p>
      </Section>
    </div>
  );
}
