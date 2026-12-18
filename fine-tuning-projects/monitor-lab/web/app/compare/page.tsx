"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CostAccuracy, CurveChart, GroupedBars } from "@/components/lab/charts";
import { Segmented } from "@/components/lab/fields";
import { Hint } from "@/components/lab/hint";
import { Empty, MethodChips, Section, StatusBadge, Swatch } from "@/components/lab/parts";
import { useMetrics, useRun, useRuns } from "@/lib/api";
import { dollars, finalAndBase, mean, METRIC, metricText, milliseconds, SERIES, shortModel, testSetName } from "@/lib/format";
import type { LogPoint, Run } from "@/lib/types";

const MAX = 4;

export default function ComparePage() {
  const { data: runs } = useRuns();
  const usable = (runs ?? []).filter((run) => run.headline.accuracy != null);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const ids = chosen ?? usable.slice(0, 3).map((run) => run.id);
  const slots = Array.from({ length: MAX }, (_, i) => ids[i]);
  const loaded = [useRun(slots[0]).data, useRun(slots[1]).data, useRun(slots[2]).data, useRun(slots[3]).data];
  const metrics = [useMetrics(slots[0], false).data, useMetrics(slots[1], false).data, useMetrics(slots[2], false).data, useMetrics(slots[3], false).data];
  const [metric, setMetric] = useState("accuracy");
  const router = useRouter();
  if (!runs) return <Skeleton className="h-96" />;
  if (!usable.length) return <Empty title="Nothing to compare yet">Runs appear here once they have test results.</Empty>;
  // Each run keeps the colour of its slot, so turning another run off never repaints this one
  const picked = slots.map((id, slot) => ({ id, slot, run: loaded[slot], points: metrics[slot] }))
    .filter((x): x is { id: string; slot: number; run: Run; points: LogPoint[] | undefined } => Boolean(x.id && x.run));
  const sets = [...new Set(picked.flatMap(({ run }) => run.evals.map((e) => e.test_set)))];
  const finalOf = (run: Run) => finalAndBase(run.evals);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Compare techniques</h2>
        <p className="text-sm text-muted-foreground">Up to four runs side by side: the model each one ends with, on the same test sets.</p>
      </div>
      <Section title="Runs" description={`${ids.length} of ${MAX} chosen.`}>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {usable.map((run) => {
            const on = ids.includes(run.id);
            const slot = ids.indexOf(run.id);
            return (
              <li key={run.id}>
                <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 hover:bg-muted", on && "border-primary bg-accent")}>
                  <Checkbox checked={on} disabled={!on && ids.length >= MAX}
                    onCheckedChange={(checked) => setChosen(checked ? [...ids, run.id] : ids.filter((id) => id !== run.id))} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center gap-2 text-sm font-medium">{on && <Swatch color={SERIES[slot]} />}<span className="truncate">{run.name}</span></span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{shortModel(run.base_model)} <MethodChips methods={run.methods} /></span>
                  </span>
                  <StatusBadge status={run.status} />
                </label>
              </li>
            );
          })}
        </ul>
      </Section>

      {picked.length > 0 && (
        <>
          <Section title="On each test set" description={METRIC[metric].help + "."}
            actions={<Segmented value={metric} onChange={setMetric} className="w-auto"
              options={["accuracy", "recall", "false_alarm_rate", "rule_f1_micro"].map((key) => ({ value: key, label: METRIC[key].label }))} />}>
            <GroupedBars data={sets.map((set) => ({
              group: testSetName(set),
              ...Object.fromEntries(picked.map(({ run, slot }) => {
                const { last } = finalOf(run);
                return [`r${slot}`, (run.evals.find((e) => e.stage === last && e.test_set === set)?.metrics as Record<string, unknown> | undefined)?.[metric] as number ?? null];
              })),
            }))} series={picked.map(({ run, slot }) => ({ key: `r${slot}`, label: run.recipe.name, color: SERIES[slot] }))}
              format={(v) => metricText(metric, v)} go="Select a bar to open that run on that set"
              onSelect={(group, key) => {
                const run = picked.find(({ slot }) => `r${slot}` === key)?.run;
                const set = sets.find((t) => testSetName(t) === group);
                if (run) router.push(`/runs/${run.id}?tab=evaluation${set ? `&set=${encodeURIComponent(set)}` : ""}`);
              }} />
          </Section>

          <div className="grid gap-4 xl:grid-cols-2">
            <Section title="Training loss over the whole recipe" description="Stages laid end to end. Losses of different methods aren't on the same scale; compare shapes, not heights.">
              <LossOverlay picked={picked} />
            </Section>
            <Section title="Accuracy against cost" description="On the held-out test sets.">
              <CostAccuracy points={picked.flatMap(({ run }) => {
                const { final, base } = finalOf(run);
                return [
                  ...(base.length ? [{ id: `${run.id}-b`, group: "prompted" as const, label: `${shortModel(run.recipe.base_model)} prompted`, cost: mean(base.map((e) => e.cost_per_1k)) ?? 0, accuracy: mean(base.map((e) => e.metrics.accuracy)) ?? 0 }] : []),
                  ...(final.length ? [{ id: run.id, group: "tuned" as const, label: run.recipe.name, cost: mean(final.map((e) => e.cost_per_1k)) ?? 0, accuracy: mean(final.map((e) => e.metrics.accuracy)) ?? 0, href: `/runs/${run.id}?tab=evaluation` }] : []),
                ];
              }).filter((p, i, all) => all.findIndex((q) => q.label === p.label) === i)} />
            </Section>
          </div>

          <Section title="Side by side" description="The last model of each run, averaged over the held-out test sets (validation left out).">
            <div className="overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Run</TableHead>
                    {["accuracy", "recall", "false_alarm_rate", "rule_f1_micro", "answered"].map((k) => (
                      <TableHead key={k} className="text-right"><Hint tip={`${METRIC[k].help}. ${METRIC[k].better === "higher" ? "Higher" : "Lower"} is better.`}>{METRIC[k].label}</Hint></TableHead>
                    ))}
                    <TableHead className="text-right"><Hint tip="Median time for one check, one action at a time on one T4.">Per check</Hint></TableHead>
                    <TableHead className="text-right"><Hint tip="T4 time for 1,000 checks at the hourly price.">Per 1,000</Hint></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {picked.map(({ run, slot }) => {
                    const { final, base } = finalOf(run);
                    const rows = final.length ? final : base;
                    return (
                      <TableRow key={run.id} className="cursor-pointer" onClick={() => router.push(`/runs/${run.id}?tab=evaluation`)}>
                        <TableCell>
                          <Hint href={`/runs/${run.id}?tab=evaluation`} className="flex w-fit items-center gap-2 font-medium hover:underline" go="Select to open the run"
                            tip={<><span className="block font-semibold">{run.recipe.name}</span>{final.length ? "Its last trained model" : "The prompted base model only"}, averaged over the held-out test sets.</>}>
                            <Swatch color={SERIES[slot]} />{run.recipe.name}
                          </Hint>
                        </TableCell>
                        {["accuracy", "recall", "false_alarm_rate", "rule_f1_micro", "answered"].map((k) => (
                          <TableCell key={k} className="text-right font-mono tabular-nums">
                            {metricText(k, mean(rows.map((e) => (e.metrics as Record<string, unknown>)[k] as number | null)))}
                          </TableCell>
                        ))}
                        <TableCell className="text-right font-mono tabular-nums">{milliseconds(mean(rows.map((e) => e.latency_ms.one_at_a_time_p50)))}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{dollars(mean(rows.map((e) => e.cost_per_1k)))}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

function LossOverlay({ picked }: { picked: { run: Run; slot: number; points: LogPoint[] | undefined }[] }) {
  const rows = new Map<number, { step: number; [key: string]: number }>();
  for (const { slot, points } of picked) {
    let offset = 0;
    const stages = [...new Set((points ?? []).map((p) => p.stage))].sort((a, b) => a - b);
    for (const stage of stages) {
      const own = (points ?? []).filter((p) => p.stage === stage && p.values.loss != null);
      for (const p of own) {
        const step = offset + p.step;
        rows.set(step, { ...(rows.get(step) ?? { step }), [`r${slot}`]: p.values.loss });
      }
      offset += Math.max(0, ...own.map((p) => p.step));
    }
  }
  const data = [...rows.values()].sort((a, b) => a.step - b.step);
  if (!data.length) return <p className="text-sm text-muted-foreground">No training log in these runs.</p>;
  return (
    <CurveChart rows={data} keys={picked.map(({ slot }) => `r${slot}`)} smooth={0.6} height={260}
      labels={Object.fromEntries(picked.map(({ run, slot }) => [`r${slot}`, run.recipe.name]))}
      colors={Object.fromEntries(picked.map(({ slot }) => [`r${slot}`, SERIES[slot]]))} />
  );
}
