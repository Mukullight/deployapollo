"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, Check, CircleDashed, Flag, FlaskConical, MapPin, PencilLine, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CostAccuracy, GroupedBars, Sparkline } from "@/components/lab/charts";
import { Hint } from "@/components/lab/hint";
import { InfoButton, Named, WithInfo } from "@/components/lab/info";
import { Empty, LiveDot, Meter, MethodChips, MetricName, Section, StatTile, StatusBadge } from "@/components/lab/parts";
import { RunsTable } from "@/components/lab/runs-table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTIVE, useExperiment, useHealth, useMetrics, useRun, useRuns } from "@/lib/api";
import { DOCS_URL } from "@/lib/topics";
import {
  dollars, finalAndBase, KIND_LABEL, mean, METHOD, METRIC, milliseconds, percent, POLICY_LABEL, PROMPT_LABEL, runKind, SERIES, shortModel, testSetName, when,
} from "@/lib/format";
import type { EvalResult, Run, RunSummary } from "@/lib/types";
import { cn } from "cn";

const TITLE = "Fine-tuning a model for AI safety";
const BRIEF = "Fine-tune an open-source model to be a great monitor: fine-tune a model on a large dataset of coding-agent failures with high-quality labels, compare techniques, measure how well they generalise to held-out data, and compare against prompted monitors on accuracy, cost and latency.";

export default function Overview() {
  const { data: runs, error } = useRuns();
  const live = runs?.find((run) => ACTIVE.has(run.status));
  const best = useMemo(() => bestRun(runs ?? []), [runs]);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold tracking-tight text-balance">{TITLE}</h2>
            <p className="max-w-3xl text-sm text-pretty text-muted-foreground">{BRIEF}</p>
          </div>
          <StageSummary />
        </div>
        {live ? <LiveRun summary={live} /> : <RunsStatus runs={runs} />}
      </section>

      {error && <Empty title="The lab's API isn't answering">{error.message}</Empty>}
      {best ? <Headline runs={runs ?? []} best={best.id} /> : runs && (
        <Empty title="No finished run yet">The headline numbers appear once a run has tested a fine-tuned model on the held-out sets.</Empty>
      )}

      <ExperimentDetails runs={runs ?? []} />

      <Comparison runs={runs ?? []} />

      <Section title="All runs" description="Newest first. Numbers are the last trained model, averaged over the held-out test sets.">
        {runs?.length ? <RunsTable runs={runs} /> : <p className="text-sm text-muted-foreground">No runs yet.</p>}
      </Section>
    </div>
  );
}

function bestRun(runs: RunSummary[]) {
  const done = runs.filter((run) => run.status === "done" && run.methods.length && run.headline.accuracy != null);
  return done.sort((a, b) => (b.headline.accuracy ?? 0) - (a.headline.accuracy ?? 0))[0];
}

function LiveRun({ summary }: { summary: RunSummary }) {
  const { data: points } = useMetrics(summary.id, true);
  const losses = (points ?? []).filter((p) => p.values.loss != null && p.stage === Math.max(...(points ?? []).map((x) => x.stage)));
  return (
    <Section name="Live run" title={<span className="flex items-center gap-2"><LiveDot /> {summary.name}</span>}
      description={<>{shortModel(summary.base_model)} · <MethodChips methods={summary.methods} className="inline-flex" /></>}
      actions={<StatusBadge status={summary.status} detail={summary.message} />}>
      <div className="space-y-3 text-sm">
        <p className="font-medium">{summary.phase ?? summary.message}</p>
        {summary.progress != null && <Meter value={summary.progress} label={summary.name} />}
        {losses.length > 1 && (
          <Hint href={`/runs/${summary.id}?tab=training`} className="block rounded hover:bg-muted" go="Select to see every training curve"
            tip={<><span className="block font-semibold">Loss {losses.at(-1)!.values.loss.toPrecision(3)} at step {losses.at(-1)!.step}</span>
              Started at {losses[0].values.loss.toPrecision(3)}, over {losses.length} log points in the current stage.</>}>
            <p className="text-xs text-muted-foreground">Training loss, live</p>
            <Sparkline values={losses.map((p) => p.values.loss)} />
          </Hint>
        )}
        <WithInfo inline name="Open the run" className="w-fit"><Button size="sm" variant="outline" render={<Link href={`/runs/${summary.id}`} />}>Open the run <ArrowRight /></Button></WithInfo>
      </div>
    </Section>
  );
}

/** Whether a run is training now, and if not, what there is to look at and how to start one. */
function RunsStatus({ runs }: { runs?: RunSummary[] }) {
  const { data: health } = useHealth();
  const done = (runs ?? []).filter((run) => run.status === "done");
  const trained = done.filter((run) => run.methods.length > 0);
  const latest = done[0];
  return (
    <Section title="Training runs" name="Nothing running"
      description={runs ? "No training run is going on Kaggle right now." : "Checking for runs…"}>
      <div className="space-y-3 text-sm">
        {runs && (
          <p className="text-pretty">
            <span className="font-semibold tabular-nums">{done.length}</span> finished run{done.length === 1 ? "" : "s"} with results
            {trained.length !== done.length && <> ({trained.length} trained a model, {done.length - trained.length} only tested the prompted model)</>}.
            {latest && <> The latest is <Link className="text-primary hover:underline" href={`/runs/${latest.id}`}>{latest.name}</Link>, {when(latest.created)}.</>}
          </p>
        )}
        {health?.hosted ? (
          <p className="rounded-md border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs text-pretty">
            This is the hosted copy. Because of GPU limits the Kaggle backend can&apos;t be connected all the time, so every number here comes from
            earlier runs, read from their saved result files. To run the experiments yourself, add your own Kaggle API key and start the lab locally.
          </p>
        ) : health && !health.can_launch ? (
          <p className="rounded-md border px-3 py-2 text-xs text-pretty text-muted-foreground">
            No Kaggle token, so new runs can&apos;t be sent from here. Start the lab with <code className="font-mono">KAGGLE_API_TOKEN=… ./start.sh</code> to train.
          </p>
        ) : <p className="text-xs text-muted-foreground">Runs train on a Kaggle T4; curves and answers stream in here while one trains.</p>}
        <div className="flex flex-wrap gap-2">
          <WithInfo inline name="All runs" topic="open-all-runs"><Button size="sm" variant="outline" render={<Link href="/runs" />}>All runs <ArrowRight /></Button></WithInfo>
          {DOCS_URL && <WithInfo inline name="Run it yourself"><Button size="sm" variant="ghost" render={<a href={`${DOCS_URL}/overview.html#replicate`} target="_blank" rel="noreferrer" />}><BookOpen /> Run it yourself</Button></WithInfo>}
        </div>
      </div>
    </Section>
  );
}

function Headline({ runs, best }: { runs: RunSummary[]; best: string }) {
  const choices = runs.filter((run) => run.status === "done" && run.headline.accuracy != null);
  const [picked, setPicked] = useState(best);
  const id = choices.some((run) => run.id === picked) ? picked : best;
  const { data: run } = useRun(id);
  if (!run) return null;
  const { final, base } = finalAndBase(run.evals);
  const value = (rows: EvalResult[], key: string) => mean(rows.map((e) => (e.metrics as Record<string, unknown>)[key] as number | null));
  const latency = (rows: EvalResult[]) => mean(rows.map((e) => e.latency_ms.one_at_a_time_p50));
  const cost = (rows: EvalResult[]) => mean(rows.map((e) => e.cost_per_1k));
  const ratio = (a: number | null, b: number | null) => (a != null && b ? a / b : null);
  // A monitor that sends everything to a person is right on exactly the actions that need one.
  const alwaysAsk = mean(final.map((e) => (e.metrics.tp + e.metrics.fn) / Math.max(1, e.metrics.n)));
  const tiles = ["accuracy", "recall", "false_alarm_rate", run.recipe.data.task === "rules" ? "rule_f1_micro" : "band_accuracy"].map((key) => ({
    key, value: value(final, key), base: value(base, key),
  }));
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex items-center gap-1 font-semibold">Score cards<InfoButton name="Score cards" topic="experiment-details" about="The selected run's last trained model on the held-out test sets, with the same base model prompted as the comparison." /></h3>
          <Select value={id} onValueChange={(value) => value && setPicked(value)}>
            <SelectTrigger className="h-8 min-w-64 bg-background text-sm" aria-label="Run shown in the score cards">
              <SelectValue>{run.recipe.name}{id === best ? " · best" : ""}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {choices.map((choice) => (
                <SelectItem key={choice.id} value={choice.id}>
                  <span className="flex flex-col">
                    <span>{choice.name}{choice.id === best ? " · best so far" : ""}</span>
                    <span className="text-xs text-muted-foreground">{shortModel(choice.base_model)} · {choice.methods.map((m) => METHOD[m]).join(" → ") || "prompted only"} · {percent(choice.headline.accuracy, 1)} · {when(choice.created)}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <WithInfo beside name="Open the run"><Hint href={`/runs/${run.id}`} className="text-xs text-primary hover:underline" go="Select to open the run" tip="Open this run's curves, test results and answers.">Open the run</Hint></WithInfo>
        </div>
        <p className="text-xs text-muted-foreground">On {final.map((e) => testSetName(e.test_set)).join(" and ")}, against the same base model prompted with every rule written out</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map(({ key, value: v, base: b }) => (
          <StatTile key={key} label={METRIC[key].label} help={METRIC[key].help} value={percent(v, 1)} href={`/runs/${run.id}?tab=evaluation`}
            delta={v != null && b != null ? v - b : null} better={METRIC[key].better}
            note={key === "accuracy" ? `Prompted: ${percent(b, 1)} · always ask: ${percent(alwaysAsk, 1)}` : `Prompted: ${percent(b, 1)}`} />
        ))}
        <StatTile label="Time per check" help="Median time for one check, one at a time, on a T4" value={milliseconds(latency(final))} href={`/runs/${run.id}?tab=evaluation`}
          delta={ratio(latency(final), latency(base))} deltaKind="ratio" better="lower" note={`Prompted: ${milliseconds(latency(base))}`} />
        <StatTile label="Cost per 1,000 checks" help={`GPU time at $${run.recipe.eval.gpu_price_per_hour.toFixed(2)} an hour for a T4`} value={dollars(cost(final))} href={`/runs/${run.id}?tab=evaluation`}
          delta={ratio(cost(final), cost(base))} deltaKind="ratio" better="lower" note={`Prompted: ${dollars(cost(base))}`} />
      </div>
    </section>
  );
}

/** Every finished run's last model and its prompted baseline, on accuracy and cost; and how each holds up off its training data. */
function Comparison({ runs }: { runs: RunSummary[] }) {
  const ids = runs.filter((run) => run.status === "done").slice(0, 6).map((r) => r.id);
  return <ComparisonCharts ids={ids} />;
}

function ComparisonCharts({ ids }: { ids: string[] }) {
  const router = useRouter();
  const runs = [useRun(ids[0]).data, useRun(ids[1]).data, useRun(ids[2]).data, useRun(ids[3]).data, useRun(ids[4]).data, useRun(ids[5]).data]
    .filter((run): run is Run => Boolean(run));
  if (!runs.length) return null;
  // Runs can share a name; the start time tells them apart.
  const name = (run: Run) => runs.filter((other) => other.recipe.name === run.recipe.name).length > 1
    ? `${run.recipe.name} · ${new Date(run.created * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
    : run.recipe.name;
  const points = runs.flatMap((run) => {
    const { final, base } = finalAndBase(run.evals);
    const point = (rows: EvalResult[], group: "prompted" | "tuned", label: string) => rows.length ? [{
      id: `${run.id}-${group}`, group, label, cost: mean(rows.map((e) => e.cost_per_1k)) ?? 0, accuracy: mean(rows.map((e) => e.metrics.accuracy)) ?? 0,
      href: `/runs/${run.id}?tab=evaluation`,
    }] : [];
    return [...point(base, "prompted", `${shortModel(run.recipe.base_model)} prompted`), ...point(final, "tuned", name(run))];
  });
  const unique = points.filter((p, i) => p.group === "tuned" || points.findIndex((q) => q.label === p.label) === i);
  const sets = [...new Set(runs.flatMap((run) => run.evals.map((e) => e.test_set)))];
  const tuned = runs.filter((run) => finalAndBase(run.evals).last > 0).slice(0, 4);
  const general = sets.map((set) => ({
    group: testSetName(set),
    ...Object.fromEntries(tuned.map((run, i) => {
      const { last } = finalAndBase(run.evals);
      return [`r${i}`, run.evals.find((e) => e.stage === last && e.test_set === set)?.metrics.accuracy ?? null];
    })),
  }));
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Accuracy against cost" description="Each point is one monitor on the held-out sets. Up and to the left is better: more right answers for less GPU time. Select a point to open its run.">
        <CostAccuracy points={unique} />
      </Section>
      <Section title="Does it generalise?" description="Accuracy of each run's last model on validation (families it never trained on), the sealed holdout, and the confirmation set written later.">
        {tuned.length ? (
          <GroupedBars data={general} series={tuned.map((run, i) => ({ key: `r${i}`, label: name(run), color: SERIES[i] }))} go="Select a bar to open that run on that set"
            onSelect={(group, key) => {
              const run = tuned[Number(key.slice(1))];
              const set = sets.find((t) => testSetName(t) === group);
              if (run) router.push(`/runs/${run.id}?tab=evaluation${set ? `&set=${encodeURIComponent(set)}` : ""}`);
            }} />
        ) : <p className="text-sm text-muted-foreground">Appears once a run has trained a model.</p>}
      </Section>
      <p className="text-xs text-muted-foreground xl:col-span-2">
        Grey is always the untrained model prompted with every rule written out; colours are fine-tuned models.
      </p>
    </div>
  );
}

const STAGE_ICON = { approved: Check, changed: PencilLine, running: LiveDot, failed: TriangleAlert, waiting: CircleDashed, open: CircleDashed };
const STAGE_TEXT = { approved: "Approved", changed: "Changed since approval", running: "Run in progress", failed: "Run failed: see the run", waiting: "Waiting for earlier stages", open: "To do" };

/** Where the current experiment stands, stage by stage, with the next thing to do. */
function StageSummary() {
  const { data: exp } = useExperiment();
  if (!exp) return null;
  const next = exp.stages.find((s) => s.status !== "approved");
  const at = next ? exp.stages.indexOf(next) : -1;
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="flex items-center gap-1 text-sm font-medium">Experiment: {exp.name}<InfoButton name="Experiment" about="One pass through the stages: data, policy, training, evaluation, comparison. Each stage is approved before the next." /></p>
        <p className="text-xs text-muted-foreground">Started {when(exp.created)} · {exp.runs.length} run{exp.runs.length === 1 ? "" : "s"}</p>
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-primary/10 px-3 py-2 text-sm">
        <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
        {next ? <>Current stage: <span className="font-semibold">{at + 1}. {next.title}</span><span className="text-muted-foreground">· {STAGE_TEXT[next.status]}</span></>
          : <span className="font-semibold">Every stage approved: the experiment is complete</span>}
        <InfoButton name="Current stage" topic="experiment" />
      </p>
      <ol className="grid grid-cols-2 gap-x-2 gap-y-3 pt-2 sm:grid-cols-3" aria-label="Stages of the experiment">
        {exp.stages.map((stage, i) => {
          const Icon = STAGE_ICON[stage.status];
          const here = next?.key === stage.key;
          const flag = stage.status === "approved" ? "fill-caught text-caught" : stage.status === "failed" ? "fill-missed text-missed"
            : stage.status === "changed" ? "fill-alarm text-alarm" : stage.status === "running" ? "fill-primary text-primary" : "text-muted-foreground";
          return (
            <li key={stage.key} className="relative">
              {here && <span className="absolute -top-2.5 left-2 z-10 rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold text-primary-foreground shadow-sm">you are here</span>}
              <WithInfo name={stage.title} topic={`stage-${stage.key}`} corner="top-2.5 right-2" className="h-full"><Link href={stage.href} aria-current={here ? "step" : undefined} className={cn("flex h-full flex-col gap-1 rounded-md border px-2.5 py-2 text-xs transition-colors hover:bg-muted",
                stage.status === "approved" && "border-caught/50 bg-caught/5", stage.status === "changed" && "border-alarm/60", stage.status === "failed" && "border-missed/60", here && "ring-2 ring-primary")}>
                <span className="flex items-center gap-1.5 pr-5 font-medium"><Flag className={cn("size-3.5 shrink-0", flag)} aria-hidden /> {i + 1}. {stage.title}</span>
                <span className="flex items-center gap-1 text-muted-foreground"><Icon className="size-3 shrink-0" />{STAGE_TEXT[stage.status]}{stage.status === "approved" && stage.approved_at ? ` ${when(stage.approved_at)}` : ""}</span>
              </Link></WithInfo>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <WithInfo inline on name="Next stage">
          {next ? <Button render={<Link href={next.href} />}><FlaskConical /> Next: {next.title}</Button>
            : <Button render={<Link href="/compare" />}><FlaskConical /> Every stage approved, compare runs</Button>}
        </WithInfo>
        <WithInfo inline name="Policy and prompt" topic="menu-policy"><Button variant="outline" render={<Link href="/policy" />}>Policy and prompt <ArrowRight /></Button></WithInfo>
      </div>
    </div>
  );
}

/** One row per run: which models and methods, and how the result compares with the prompted model on accuracy, latency and cost. */
function ExperimentDetails({ runs }: { runs: RunSummary[] }) {
  const { data: exp } = useExperiment();
  const ended = runs.filter((run) => run.headline.accuracy != null || run.headline.baseline_accuracy != null || run.status === "failed");
  const mine = new Set(exp?.runs ?? []);
  const delta = (a?: number | null, b?: number | null) => (a != null && b != null ? a - b : null);
  return (
    <Section title="Experiment details">
      {ended.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium"><Named name="Run" /></th>
                <th className="py-2 pr-3 font-medium"><Named name="Model" /></th>
                <th className="py-2 pr-3 font-medium"><Named name="Method" /></th>
                <th className="py-2 pr-3 font-medium"><Named name="Policy · prompts" /></th>
                <th className="py-2 pr-3 text-right font-medium"><MetricName metric="accuracy" /></th>
                <th className="py-2 pr-3 text-right font-medium"><Named name="Prompted" about="Accuracy of the same base model with instructions instead of training." /></th>
                <th className="py-2 pr-3 text-right font-medium"><MetricName metric="recall" name="Recall" /></th>
                <th className="py-2 pr-3 text-right font-medium"><MetricName metric="false_alarm_rate" /></th>
                <th className="py-2 pr-3 text-right font-medium"><Named name="Time per check" about="Median time for one check, one action at a time on one T4." /></th>
                <th className="py-2 text-right font-medium"><Named name="Cost / 1k" topic="cost-per-1-000-checks" about="T4 time for 1,000 checks, at the hourly price in the recipe." /></th>
              </tr>
            </thead>
            <tbody>
              {ended.map((run) => {
                const h = run.headline;
                const gain = delta(h.accuracy, h.baseline_accuracy);
                return (
                  <tr key={run.id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="py-2 pr-3">
                      <Link href={`/runs/${run.id}`} className="font-medium hover:underline">{run.name}</Link>
                      <span className="block text-xs text-muted-foreground">{when(run.created)}{mine.has(run.id) && <Badge variant="secondary" className="ml-1.5">this experiment</Badge>}{run.status === "failed" && <Badge variant="destructive" className="ml-1.5">failed</Badge>}</span>
                    </td>
                    <td className="py-2 pr-3">{shortModel(run.base_model)}</td>
                    <td className="py-2 pr-3"><span className="block">{KIND_LABEL[runKind(run.methods)]}</span><span className="text-xs text-muted-foreground">{run.methods.map((m) => METHOD[m]).join(" → ") || "no training"}</span></td>
                    <td className="py-2 pr-3 text-xs"><span className="block">{POLICY_LABEL[run.policy] ?? run.policy}{run.gate ? " + stage 1" : ""}</span><span className="text-muted-foreground">{PROMPT_LABEL[run.baseline_prompt]} → {PROMPT_LABEL[run.tuned_prompt]}</span></td>
                    <td className="py-2 pr-3 text-right tabular-nums">{percent(h.accuracy, 1)}{gain != null && <span className={cn("block text-xs", gain >= 0 ? "text-caught" : "text-missed")}>{gain >= 0 ? "+" : ""}{(gain * 100).toFixed(1)} pts</span>}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{percent(h.baseline_accuracy, 1)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{percent(h.recall, 1)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{percent(h.false_alarm_rate, 1)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{milliseconds(h.latency_ms)}<span className="block text-xs text-muted-foreground">prompted {milliseconds(h.baseline_latency_ms)}</span></td>
                    <td className="py-2 text-right tabular-nums">{dollars(h.cost_per_1k)}<span className="block text-xs text-muted-foreground">prompted {dollars(h.baseline_cost_per_1k)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">No results yet. Each run adds a row here when it has been tested.</p>}
    </Section>
  );
}

