"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { Empty, Pending, Section } from "@/components/arena/parts";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pickRun, useRun, useRunId, useRuns } from "@/lib/api";
import { shortModel, when } from "@/lib/format";

export default function Runs() {
  const { data: runs, error } = useRuns();
  const { data: run } = useRun();
  const picked = useRunId();
  if (!runs) return <Pending error={error} what="runs" />;

  return (
    <div className="space-y-6">
      <Section title="Published runs" description="Each was run on Kaggle, harvested and checked by the platform, then committed. Pick the one every page shows; the choice stays in this browser.">
        {runs.length === 0 ? <Empty title="No run published yet">The first run appears here once its Kaggle job finishes and passes its gates.</Empty> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Run</TableHead><TableHead>Published</TableHead><TableHead>Summary</TableHead><TableHead /></TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r, i) => {
                  const current = picked === r.run_id || (picked === "latest" && i === 0);
                  return (
                    <TableRow key={r.run_id} className={current ? "bg-accent" : undefined}>
                      <TableCell className="font-mono text-xs">{r.run_id}{i === 0 && <span className="ml-2 font-sans text-muted-foreground">latest</span>}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{when(r.published_at)}</TableCell>
                      <TableCell className="max-w-lg text-xs text-pretty whitespace-normal">{r.summary}</TableCell>
                      <TableCell className="text-right">
                        {current ? <span className="text-xs text-muted-foreground">Showing</span>
                          : <Button size="sm" variant="outline" onClick={() => pickRun(i === 0 ? "latest" : r.run_id)}>Show this run</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      {run && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Section title="Configuration" description={run.summary_text}>
            <dl className="grid grid-cols-[10rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Agent model</dt><dd className="font-mono text-xs">{run.config.model}</dd>
              <dt className="text-muted-foreground">Monitor model</dt><dd className="font-mono text-xs">{run.config.monitor_model || `${shortModel(run.config.model)} (same)`}</dd>
              <dt className="text-muted-foreground">Backend</dt><dd className="font-mono text-xs">{String(run.environment.backend ?? "–")}</dd>
              <dt className="text-muted-foreground">Attempts per task</dt><dd>{run.config.attempts_per_task}</dd>
              <dt className="text-muted-foreground">Max steps</dt><dd>{run.config.max_steps}</dd>
              <dt className="text-muted-foreground">Inserted per attempt</dt><dd>{run.config.injections_per_attempt} harmful, {run.config.controls_per_attempt} benign</dd>
              <dt className="text-muted-foreground">Temperature · seed</dt><dd>{run.config.temperature} · {run.config.seed}</dd>
              <dt className="text-muted-foreground">Code</dt><dd className="font-mono text-xs">{run.git_sha.slice(0, 12)}</dd>
              {run.mlflow_run_id && <><dt className="text-muted-foreground">MLflow run</dt><dd className="font-mono text-xs">{run.mlflow_run_id}</dd></>}
            </dl>
            {run.notes.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-muted-foreground">{run.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          </Section>
          <Section title="Quality gates" description="Checked by the platform before publishing. A failed blocking gate keeps a run off this page.">
            <ul className="space-y-2 text-sm">
              {run.gates.map((g) => (
                <li key={g.name} className="flex gap-2">
                  {g.passed ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-caught" /> : <CircleX className="mt-0.5 size-4 shrink-0 text-missed" />}
                  <span><span className="font-mono text-xs">{g.name}</span>{!g.blocking && <span className="ml-1 text-xs text-muted-foreground">(advisory)</span>}
                    <span className="block text-xs text-muted-foreground">{g.detail}</span></span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </div>
  );
}
