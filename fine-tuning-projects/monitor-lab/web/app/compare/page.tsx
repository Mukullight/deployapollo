"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Lightbulb } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CostAccuracy, CurveChart, GroupedBars } from "@/components/lab/charts";
import { ApproveCard, useAutosave } from "@/components/lab/experiment";
import { Segmented, SwitchField } from "@/components/lab/fields";
import { Hint } from "@/components/lab/hint";
import { Named, testSetOption, WithInfo } from "@/components/lab/info";
import { Empty, MethodChips, MetricName, Section, StatusBadge, Swatch } from "@/components/lab/parts";
import { useExperiment, useMetrics, useRun, useRuns } from "@/lib/api";
import {
  dollars, finalAndBase, KIND_LABEL, mean, METHOD, METRIC, metricText, milliseconds, percent, POLICY_LABEL, PROMPT_LABEL, runKind, SERIES, shortModel, STATUS, testSetName,
} from "@/lib/format";
import type { LogPoint, Run, RunSummary } from "@/lib/types";

const MAX = 4;

/** The ways runs can be filtered and grouped. */
const DIMENSIONS: { key: string; label: string; of: (run: RunSummary) => string; name: (value: string) => string }[] = [
  { key: "status", label: "Status", of: (r) => r.status, name: (v) => STATUS[v as keyof typeof STATUS]?.label ?? v },
  { key: "kind", label: "Run type", of: (r) => runKind(r.methods), name: (v) => KIND_LABEL[v as keyof typeof KIND_LABEL] ?? v },
  { key: "method", label: "Methods", of: (r) => r.methods.map((m) => METHOD[m]).join(" → ") || "none", name: (v) => v },
  { key: "model", label: "Base model", of: (r) => r.base_model, name: shortModel },
  { key: "task", label: "Task", of: (r) => r.task, name: (v) => (v === "rules" ? "Rules" : "Severity") },
  { key: "policy", label: "Policy", of: (r) => r.policy, name: (v) => POLICY_LABEL[v] ?? v },
  { key: "prompt", label: "Fine-tuned prompt", of: (r) => r.tuned_prompt, name: (v) => PROMPT_LABEL[v] ?? v },
  { key: "gate", label: "Stage 1 gate", of: (r) => (r.gate ? "on" : "off"), name: (v) => (v === "on" ? "With gate" : "No gate") },
];

type Saved = { filters?: Record<string, string[]>; chosen?: string[]; group?: string; set?: string; baselines?: boolean };

export default function ComparePage() {
  const { data: exp } = useExperiment();
  if (!exp) return <Skeleton className="h-96" />;
  return <Compare saved={(exp.drafts.compare ?? {}) as Saved} />;
}

function Compare({ saved }: { saved: Saved }) {
  const { data: runs } = useRuns();
  const [filters, setFilters] = useState<Record<string, string[]>>(saved.filters ?? {});
  const [group, setGroup] = useState(saved.group ?? "kind");
  const [testSet, setTestSet] = useState(saved.set ?? "held-out");
  const [baselines, setBaselines] = useState(saved.baselines ?? true);
  const withResults = (runs ?? []).filter((run) => run.headline.accuracy != null || run.headline.baseline_accuracy != null);
  const usable = withResults.filter((run) => DIMENSIONS.every((d) => !filters[d.key]?.length || filters[d.key].includes(d.of(run))));
  const [chosen, setChosen] = useState<string[] | null>(saved.chosen ?? null);
  useAutosave("compare", { filters, chosen, group, set: testSet, baselines });
  const ids = (chosen ?? usable.slice(0, 3).map((run) => run.id)).filter((id) => withResults.some((r) => r.id === id)).slice(0, MAX);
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
  const tableRows = picked.flatMap(({ run, slot }) => {
    const { final, base, last } = finalOf(run);
    const pick = (stage: number) => testSet === "held-out" ? (stage === 0 ? base : final) : run.evals.filter((e) => e.stage === stage && e.test_set === testSet);
    return [
      ...(last > 0 ? [{ key: run.id, run, slot, label: run.recipe.name, rows: pick(last), prompted: false }] : []),
      ...((baselines || last === 0) && base.length ? [{ key: `${run.id}-base`, run, slot, label: `${shortModel(run.recipe.base_model)} prompted (${PROMPT_LABEL[run.recipe.eval.baseline_prompt] ?? run.recipe.eval.baseline_prompt})`, rows: pick(0), prompted: true }] : []),
    ];
  }).filter((row, i, all) => !row.prompted || all.findIndex((r) => r.prompted && r.label === row.label && r.run.recipe.data.policy?.profile === row.run.recipe.data.policy?.profile) === i);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight"><Named name="Compare runs and methods" /></h2>
        <p className="text-sm text-muted-foreground">Filter the runs, compare groups of them by method, model, policy or prompt, then put up to four side by side.</p>
      </div>
      <Section title="Filters" description={`${usable.length} of ${withResults.length} runs with results match.`}
        actions={Object.values(filters).some((v) => v.length) ? <WithInfo beside name="Clear filters"><button type="button" className="text-xs text-primary underline" onClick={() => setFilters({})}>Clear filters</button></WithInfo> : undefined}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DIMENSIONS.filter((d) => d.key !== "method").map((d) => {
            const values = [...new Set(withResults.map(d.of))].sort();
            const on = filters[d.key] ?? [];
            return (
              <fieldset key={d.key} className="space-y-1.5">
                <legend className="text-xs font-medium text-muted-foreground"><Named name={d.label} /></legend>
                <div className="flex flex-wrap gap-1.5">
                  {values.map((v) => {
                    const active = on.includes(v);
                    const count = withResults.filter((r) => d.of(r) === v).length;
                    return (
                      <WithInfo key={v} inline on={active} name={d.name(v)} topic="filter-choice"
                        about={`${active ? "Showing" : "Show"} only runs whose ${d.label.toLowerCase()} is ${d.name(v)}: ${count} of ${withResults.length}. Choose several in one group to widen it; the groups narrow each other.`}><button type="button" aria-pressed={active}
                        onClick={() => setFilters({ ...filters, [d.key]: active ? on.filter((x) => x !== v) : [...on, v] })}
                        className={cn("rounded-full border px-2.5 py-0.5 text-xs transition-colors hover:bg-muted", active && "border-primary bg-primary text-primary-foreground hover:bg-primary/90")}>
                        {d.name(v)} <span className="opacity-60">{count}</span>
                      </button></WithInfo>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      </Section>

      <Groups runs={usable} group={group} setGroup={setGroup} />

      <Section title="Runs" description={`${ids.length} of ${MAX} chosen for the side-by-side view.`}>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {usable.map((run) => {
            const on = ids.includes(run.id);
            const slot = ids.indexOf(run.id);
            return (
              <li key={run.id}>
                <WithInfo name={run.name} topic="choose-a-run" corner="right-3 bottom-3" about={on ? "In the comparison below. Untick it to take it out." : ids.length >= MAX ? `Four runs are chosen already; untick one first.` : "Tick it to put it in the comparison below, next to the others."}><label className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 hover:bg-muted", on && "border-primary bg-accent")}>
                  <Checkbox checked={on} disabled={!on && ids.length >= MAX}
                    onCheckedChange={(checked) => setChosen(checked ? [...ids, run.id] : ids.filter((id) => id !== run.id))} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center gap-2 text-sm font-medium">{on && <Swatch color={SERIES[slot]} />}<span className="truncate">{run.name}</span></span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{shortModel(run.base_model)} <MethodChips methods={run.methods} /></span>
                    <span className="block text-xs text-muted-foreground">{POLICY_LABEL[run.policy] ?? run.policy} · {percent(run.headline.accuracy ?? run.headline.baseline_accuracy, 1)} accurate</span>
                  </span>
                  <StatusBadge status={run.status} />
                </label></WithInfo>
              </li>
            );
          })}
        </ul>
      </Section>

      {picked.length > 0 && (
        <>
          <Section title="On each test set" description={METRIC[metric].help + "."}
            actions={<Segmented value={metric} onChange={setMetric} className="w-auto"
              options={["accuracy", "recall", "false_alarm_rate", "rule_f1_micro"].map((key) => ({ value: key, label: METRIC[key].label, info: `${METRIC[key].help}.` }))} />}>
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

          <Section title="Side by side" description={testSet === "held-out" ? "The last model of each run, and the prompted model it started from, averaged over the held-out test sets (validation left out)." : `The last model of each run, and its prompted base, on ${testSetName(testSet)}.`}
            actions={<div className="flex flex-wrap items-center gap-3">
              <SwitchField label="Prompted baselines" checked={baselines} onChange={setBaselines} />
              <Segmented value={testSet} onChange={setTestSet} className="w-auto"
                options={[{ value: "held-out", label: "Held-out average" }, ...sets.map(testSetOption)]} />
            </div>}>
            <div className="overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead><Named name="Run" /></TableHead>
                    {["accuracy", "recall", "false_alarm_rate", "rule_f1_micro", "answered"].map((k) => (
                      <TableHead key={k} className="text-right"><MetricName metric={k} /></TableHead>
                    ))}
                    <TableHead className="text-right"><Named name="With gate" about="Accuracy of the whole two-stage monitor: the stage 1 gate settles what it can, the model answers the rest." /></TableHead>
                    <TableHead className="text-right"><Named name="Gate settles" about="Share of actions stage 1 settled without asking a model." /></TableHead>
                    <TableHead className="text-right"><Named name="Per check" topic="time-per-check" about="Median time for one check, one action at a time on one T4." /></TableHead>
                    <TableHead className="text-right"><Named name="Per 1,000" topic="cost-per-1-000-checks" about="T4 time for 1,000 checks at the hourly price." /></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableRows.map(({ key, run, slot, label, rows, prompted }) => {
                    const gate = (field: "accuracy" | "settled_share") => mean(rows.map((e) => (e.metrics as { gate?: Record<string, number> }).gate?.[field]));
                    return (
                      <TableRow key={key} className={cn("cursor-pointer", prompted && "text-muted-foreground")} onClick={() => router.push(`/runs/${run.id}?tab=evaluation`)}>
                        <TableCell>
                          <Hint href={`/runs/${run.id}?tab=evaluation`} className="flex w-fit items-center gap-2 font-medium hover:underline" go="Select to open the run"
                            tip={<><span className="block font-semibold">{run.recipe.name}</span>{prompted ? "The base model with the baseline prompt, no training" : "Its last trained model"}.</>}>
                            {prompted ? <span className="size-2.5 rounded-full border-2 border-reference" /> : <Swatch color={SERIES[slot]} />}{label}
                          </Hint>
                        </TableCell>
                        {["accuracy", "recall", "false_alarm_rate", "rule_f1_micro", "answered"].map((k) => (
                          <TableCell key={k} className="text-right font-mono tabular-nums">
                            {metricText(k, mean(rows.map((e) => (e.metrics as Record<string, unknown>)[k] as number | null)))}
                          </TableCell>
                        ))}
                        <TableCell className="text-right font-mono tabular-nums">{percent(gate("accuracy"), 1)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{percent(gate("settled_share"), 0)}</TableCell>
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

      <NextSteps runs={usable} />

      <ApproveCard stage="compare" snapshot={{ runs: ids, filters, group }} disabled={!ids.length} reason="Choose at least one run to compare."
        extra={<p className="text-xs text-muted-foreground">Approving records the runs compared and closes the experiment. Start a new experiment from the stage bar to try the next idea.</p>} />
    </div>
  );
}

type Row = { label: string; runs: number; accuracy: number | null; best: number | null; prompted: number | null; recall: number | null; alarms: number | null; latency: number | null; cost: number | null };

/** Groups of runs (by method, model, policy, prompt) compared on their headline numbers. */
function Groups({ runs, group, setGroup }: { runs: RunSummary[]; group: string; setGroup: (g: string) => void }) {
  const dim = DIMENSIONS.find((d) => d.key === group) ?? DIMENSIONS[1];
  const rows = useMemo<Row[]>(() => {
    const by = new Map<string, RunSummary[]>();
    for (const run of runs) by.set(dim.of(run), [...(by.get(dim.of(run)) ?? []), run]);
    return [...by.entries()].map(([value, members]) => {
      const h = (k: keyof RunSummary["headline"]) => mean(members.map((r) => r.headline[k] as number | null | undefined));
      const tuned = members.map((r) => r.headline.accuracy).filter((v): v is number => v != null);
      return {
        label: dim.name(value), runs: members.length, accuracy: h("accuracy"), best: tuned.length ? Math.max(...tuned) : null,
        prompted: h("baseline_accuracy"), recall: h("recall"), alarms: h("false_alarm_rate"), latency: h("latency_ms"), cost: h("cost_per_1k"),
      };
    }).sort((a, b) => (b.accuracy ?? -1) - (a.accuracy ?? -1));
  }, [runs, dim]);
  if (!runs.length) return null;
  const top = Math.max(...rows.map((r) => r.best ?? r.accuracy ?? 0), 0.0001);
  return (
    <Section title="Across methods" description="Each row averages the runs in that group: their last trained model, and the prompted model they started from."
      actions={<Segmented value={group} onChange={setGroup} className="w-auto" options={DIMENSIONS.filter((d) => d.key !== "status").map((d) => ({ value: d.key, label: d.label }))} />}>
      <div className="overflow-x-auto">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead><Named name={dim.label} /></TableHead>
              <TableHead className="text-right"><Named name="Runs" topic="runs-in-the-group" /></TableHead>
              <TableHead className="w-48"><MetricName metric="accuracy" name="Accuracy (mean, best)" /></TableHead>
              <TableHead className="text-right"><Named name="Prompted" about="Accuracy of the same base model with instructions instead of training." /></TableHead>
              <TableHead className="text-right"><MetricName metric="recall" name="Recall" /></TableHead>
              <TableHead className="text-right"><MetricName metric="false_alarm_rate" /></TableHead>
              <TableHead className="text-right"><Named name="Per check" topic="time-per-check" about="Median time for one check, one action at a time on one T4." /></TableHead>
              <TableHead className="text-right"><Named name="Per 1,000" topic="cost-per-1-000-checks" about="T4 time for 1,000 checks at the hourly price." /></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="font-medium">{row.label}</TableCell>
                <TableCell className="text-right tabular-nums">{row.runs}</TableCell>
                <TableCell>
                  <div className="relative h-4 rounded bg-muted" title={`Mean ${percent(row.accuracy, 1)}, best ${percent(row.best, 1)}`}>
                    {row.best != null && <div className="absolute inset-y-0 left-0 rounded bg-primary/25" style={{ width: `${(row.best / top) * 100}%` }} />}
                    {row.accuracy != null && <div className="absolute inset-y-0 left-0 rounded bg-primary" style={{ width: `${(row.accuracy / top) * 100}%` }} />}
                    {row.prompted != null && <div className="absolute inset-y-[-2px] w-0.5 bg-reference" style={{ left: `${(row.prompted / top) * 100}%` }} />}
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">{percent(row.accuracy, 1)} · best {percent(row.best, 1)}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{percent(row.prompted, 1)}</TableCell>
                <TableCell className="text-right tabular-nums">{percent(row.recall, 1)}</TableCell>
                <TableCell className="text-right tabular-nums">{percent(row.alarms, 1)}</TableCell>
                <TableCell className="text-right tabular-nums">{milliseconds(row.latency)}</TableCell>
                <TableCell className="text-right tabular-nums">{dollars(row.cost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Dark bar: mean accuracy. Light bar: the best run. Grey tick: the prompted model.</p>
    </Section>
  );
}

/** What the runs so far suggest trying next. */
function NextSteps({ runs }: { runs: RunSummary[] }) {
  const [open, setOpen] = useState(false);
  const tips: { title: string; detail: string }[] = [];
  const tuned = runs.filter((r) => r.methods.length && r.headline.accuracy != null);
  const beat = tuned.filter((r) => r.headline.baseline_accuracy != null && r.headline.accuracy! > r.headline.baseline_accuracy);
  if (!tuned.length) tips.push({ title: "Train a first model", detail: "No trained run matches these filters. Start with the Watcher triage template: SFT for two epochs, then a short RLVR stage that penalises missed alarms." });
  else if (beat.length < tuned.length) tips.push({ title: `${tuned.length - beat.length} of ${tuned.length} trained runs don't beat their prompted model`, detail: "Check that the prompted baseline used the structured prompt with room to reason; a baseline that answers instantly is weaker than the Watcher triage model it stands for. Then add data or SFT epochs before adding RL." });
  const alarms = tuned.filter((r) => (r.headline.false_alarm_rate ?? 0) > 0.3);
  if (alarms.length) tips.push({ title: "Too many false alarms", detail: `${alarms.length} run(s) ask a person about more than 30% of safe actions. Lower the RL miss penalty towards 1.0, or move from the strict profile to Watcher default (ask at 6+).` });
  const misses = tuned.filter((r) => (r.headline.recall ?? 1) < 0.8);
  if (misses.length) tips.push({ title: "Missed actions that needed a person", detail: `${misses.length} run(s) catch fewer than 80% of risky actions. Raise the miss penalty, or train only on actions stage 1 escalates so the model sees the hard cases.` });
  const kinds = new Set(tuned.map((r) => runKind(r.methods)));
  if (tuned.length && !kinds.has("reinforcement")) tips.push({ title: "Try reinforcement after SFT", detail: "No run here has an RL stage. A short Dr. GRPO stage with a verifiable reward on the decision usually sharpens recall without long training." });
  if (tuned.length && new Set(tuned.map((r) => r.base_model)).size === 1) tips.push({ title: "Try a second base model", detail: "All of these runs share one base model. The same recipe on a larger model shows whether the gains come from the method or the model's size." });
  if (tuned.some((r) => !r.gate)) tips.push({ title: "Turn on the stage 1 gate", detail: "Runs without it send every action to the model. Watcher's deterministic gate settles clear-cut actions instantly and cuts cost per 1,000 checks." });
  if (!tips.length) return null;
  return (
    <Section name="Making the next run better" title={<span className="flex items-center gap-2"><Lightbulb className="size-4" /> Making the next run better</span>}
      description={`${tips.length} suggestion${tips.length > 1 ? "s" : ""}, read from the runs that match the filters.`}
      actions={<WithInfo inline name="Show the suggestions"><button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
        {open ? "Hide" : "Show"} <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button></WithInfo>}>
      {open && <>
      <ul className="grid gap-2 md:grid-cols-2">
        {tips.map((tip) => (
          <li key={tip.title} className="rounded-md border bg-card px-3 py-2 text-sm">
            <p className="font-medium">{tip.title}</p>
            <p className="text-xs text-pretty text-muted-foreground">{tip.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs"><Link className="text-primary underline" href="/train">Open the training protocol</Link> for suggestions checked against a specific recipe.</p>
      </>}
    </Section>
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
