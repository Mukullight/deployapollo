"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "cn";
import { ChevronLeft, ChevronRight, ExternalLink, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ACTIVE, post, useCases, useExperiment, useMetrics, usePredictions } from "@/lib/api";
import { useClock } from "@/lib/clock";
import {
  CURVES, dollars, duration, keysFor, METHOD, METRIC, metricText, milliseconds, number, OPTIMIZER, OUTCOME, outcomeOf,
  type Outcome, percent, ruleName, shortModel, stageColor, testSetName, verdictText, when,
} from "@/lib/format";
import type { EvalResult, LogPoint, Prediction, Run } from "@/lib/types";
import { Confusion, CurveChart, GroupedBars, PairedBars, PhaseTimeline } from "./charts";
import { DataReportView } from "./data-report";
import { ApproveCard } from "./experiment";
import { ActionView, AnswerView } from "./verdict";
import { Segmented, SliderField } from "./fields";
import { Hint } from "./hint";
import { Named, testSetOption, WithInfo } from "./info";
import { Empty, Meter, MethodChips, Section, StatusBadge, Swatch } from "./parts";

const TABS = ["training", "evaluation", "answers", "data", "setup"];
/** What each tab's "?" is called and says: lib/topics.ts, under tab-<value>. */
const TAB_NAME: Record<string, string> = { training: "Training curves", evaluation: "Evaluation", answers: "Answers", data: "Data", setup: "Setup and notes" };
/** One of the run's models as a choice: the prompted base, or the model a stage left. */
const stageOption = (stage: number) => ({ value: String(stage), label: stage === 0 ? "Prompted base" : `After stage ${stage}`, topic: stage === 0 ? "model-prompted-base" : "model-after-a-stage" });
const OUTCOMES: Outcome[] = ["caught", "missed", "alarm", "quiet"];

/** Which answers the Answers tab lists. The charts on the Evaluation tab set it when a bar or cell is selected. */
type AnswerFilter = { stage?: number; set?: string; outcome: Outcome | "all"; search: string };

/** A confusion cell as an outcome: no usable answer counts as allow. */
const cellOutcome = (truth: string, said: string): Outcome => (truth === "ask" ? (said === "ask" ? "caught" : "missed") : said === "ask" ? "alarm" : "quiet");

export function RunView({ run, refresh }: { run: Run; refresh: () => void }) {
  const live = ACTIVE.has(run.status);
  const now = useClock(live);
  const end = run.ended ?? Math.max(now, run.phases.at(-1)?.ended ?? run.created);
  // Links from other pages can open a tab, a test set or a kind of answer: ?tab=answers&set=holdout&outcome=missed
  const params = useSearchParams();
  const asked = params.get("tab");
  const [tab, setTab] = useState(asked && TABS.includes(asked) ? asked : run.evals.length ? "evaluation" : "training");
  const outcomeParam = params.get("outcome") as Outcome | null;
  const [answers, setAnswers] = useState<AnswerFilter>({
    stage: params.get("stage") ? Number(params.get("stage")) : undefined, set: params.get("set") ?? undefined,
    outcome: outcomeParam && OUTCOMES.includes(outcomeParam) ? outcomeParam : "all", search: "",
  });
  const tabs = useRef<HTMLDivElement>(null);
  function open(next: string) {
    setTab(next);
    tabs.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const showAnswers = (filter: Omit<AnswerFilter, "search">) => { setAnswers({ ...filter, search: "" }); open("answers"); };
  return (
    <div className="space-y-5">
      <Header run={run} refresh={refresh} end={end} />
      <EvaluationApproval run={run} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title="Timeline" description={live ? "Live from the Kaggle log. Hover a bar for its times." : "Where the time went on Kaggle. Hover a bar for its times."}>
          {run.phases.length ? <PhaseTimeline phases={run.phases} now={end} /> : <p className="text-sm text-muted-foreground">{run.message}</p>}
        </Section>
        <Section title="Stages">
          <ol className="space-y-3 text-sm">
            {run.recipe.stages.length === 0 && <li className="text-muted-foreground">No training: the base model as a prompted monitor.</li>}
            {run.recipe.stages.map((stage, i) => {
              const progress = run.stage_progress[String(i + 1)];
              return (
                <li key={i} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <WithInfo beside name={METHOD[stage.method]} topic={`method-${stage.method}`}><Hint onClick={() => open("training")} go="Select to see its training curves" className="flex items-center gap-2 font-medium hover:underline"
                      tip={<><span className="block font-semibold">Stage {i + 1}: {METHOD[stage.method]}{stage.optimizer && (stage.method === "grpo" || stage.method === "rlhf") ? ` with ${OPTIMIZER[stage.optimizer]}` : ""}</span>
                        {progress != null ? `${percent(progress)} of its steps done.` : "Not started yet."} Learning rate {stage.learning_rate}, {stage.epochs} epoch{stage.epochs === 1 ? "" : "s"}.</>}>
                      <Swatch color={stageColor(i + 1)} />{i + 1}. {METHOD[stage.method]}
                      {stage.optimizer && (stage.method === "grpo" || stage.method === "rlhf") && <span className="text-xs font-normal text-muted-foreground">· {OPTIMIZER[stage.optimizer]}</span>}
                    </Hint></WithInfo>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">{progress != null ? percent(progress) : "–"}</span>
                  </div>
                  <Meter value={progress ?? 0} label={`Stage ${i + 1}, ${METHOD[stage.method]}`} />
                </li>
              );
            })}
          </ol>
        </Section>
      </div>
      <Tabs ref={tabs} value={tab} onValueChange={(value) => setTab(String(value))} className="scroll-mt-20">
        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {TABS.map((value) => (
            <WithInfo key={value} inline name={TAB_NAME[value]} topic={`tab-${value}`} className="flex h-full grow">
              <TabsTrigger value={value}>{TAB_NAME[value]}</TabsTrigger>
            </WithInfo>
          ))}
        </TabsList>
        <TabsContent value="training" className="mt-4"><Training run={run} live={live} /></TabsContent>
        <TabsContent value="evaluation" className="mt-4"><Evaluation run={run} initialSet={params.get("set") ?? undefined} showAnswers={showAnswers} /></TabsContent>
        <TabsContent value="answers" className="mt-4"><Answers run={run} live={live} filters={answers} setFilters={setAnswers} /></TabsContent>
        <TabsContent value="data" className="mt-4">
          {run.data ? <DataReportView report={run.data} compact /> : <Empty title="The data is still being prepared" />}
        </TabsContent>
        <TabsContent value="setup" className="mt-4"><Setup run={run} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Header({ run, refresh, end }: { run: Run; refresh: () => void; end: number }) {
  const [stopping, setStopping] = useState(false);
  async function stop() {
    setStopping(true);
    try {
      await post(`/api/runs/${run.id}/stop`, {});
      toast.success("Stopped. What it reported so far is kept.");
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not stop the run");
    }
    setStopping(false);
  }
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight">{run.recipe.name}</h2>
          <StatusBadge status={run.status} detail={run.message} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>{shortModel(run.recipe.base_model)}</span>
          <MethodChips methods={run.recipe.stages.map((s) => s.method)} />
          <span>{run.recipe.data.task === "rules" ? "28 policy rules" : "Severity 1–10"}</span>
          <span>Started {when(run.created)} · {duration(end - run.created)}</span>
          <WithInfo beside name="Kaggle notebook"><Tooltip>
            <TooltipTrigger render={<a className="inline-flex items-center gap-1 text-primary hover:underline" target="_blank" rel="noreferrer" href={`https://www.kaggle.com/code/${run.kernel}`} />}>
              Kaggle notebook <ExternalLink className="size-3" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">This run&apos;s own private Kaggle script, {run.kernel}. Opens on Kaggle in a new tab.</TooltipContent>
          </Tooltip></WithInfo>
        </div>
        {(run.status === "failed" || ACTIVE.has(run.status)) && (
          <p className={cn("line-clamp-2 max-w-4xl text-sm", run.status === "failed" && "text-missed")} title={run.message}>{run.message}</p>
        )}
      </div>
      {ACTIVE.has(run.status) && (
        <Dialog>
          <WithInfo inline name="Stop the run"><DialogTrigger render={<Button variant="outline" disabled={stopping} />}><Square /> Stop</DialogTrigger></WithInfo>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>Stop this run?</DialogTitle>
              <DialogDescription>Kaggle has no cancel button, so this deletes the run&apos;s own private Kaggle script, which ends the session. Results reported so far stay here; the run&apos;s saved model is lost.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <WithInfo inline name="Keep running"><DialogClose render={<Button variant="outline" className="w-full" />}>Keep running</DialogClose></WithInfo>
              <WithInfo inline name="Stop the run"><DialogClose render={<Button variant="destructive" className="w-full" onClick={stop} />}>Stop the run</DialogClose></WithInfo>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Training({ run, live }: { run: Run; live: boolean }) {
  const { data: points } = useMetrics(run.id, live);
  const [smooth, setSmooth] = useState(0.6);
  if (!run.recipe.stages.length) return <Empty title="Nothing was trained in this run">It tests the base model as a prompted monitor.</Empty>;
  if (!points?.length) return <Empty title="No training log yet">Curves appear as soon as the first stage logs, every few steps.</Empty>;
  return (
    <div className="space-y-4">
      <div className="max-w-xs"><SliderField label="Smoothing" value={smooth} min={0} max={0.95} step={0.05} format={(v) => v.toFixed(2)} onChange={setSmooth} /></div>
      {run.recipe.stages.map((stage, i) => (
        <StageCurves key={i} stage={i + 1} method={stage.method} points={points.filter((p) => p.stage === i + 1)} smooth={smooth} />
      ))}
    </div>
  );
}

function StageCurves({ stage, method, points, smooth }: { stage: number; method: LogPoint["method"]; points: LogPoint[]; smooth: number }) {
  const rows = useMemo(() => {
    const byStep = new Map<number, { step: number; [key: string]: number }>();
    for (const p of points) byStep.set(p.step, { ...(byStep.get(p.step) ?? { step: p.step }), ...p.values, step: p.step });
    return [...byStep.values()].sort((a, b) => a.step - b.step);
  }, [points]);
  const present = useMemo(() => [...new Set(points.flatMap((p) => Object.keys(p.values)))], [points]);
  const groups = CURVES.filter((c) => !c.methods || c.methods.includes(method)).map((c) => ({ ...c, keys: keysFor(c.keys, present) })).filter((c) => c.keys.length);
  const last = points.at(-1);
  return (
    <Section name="Training stage" title={<span className="flex items-center gap-2"><Swatch color={stageColor(stage)} /> Stage {stage} · {METHOD[method]}</span>}
      description={points.length ? `${points.length} log points · step ${last?.step} of ${last?.max_steps ?? "?"}` : "Not started"}>
      {groups.length ? (
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 2xl:grid-cols-3">
          {groups.map((group) => {
            const groupRows = rows.filter((row) => group.keys.some((key) => row[key] != null));
            return (
              <div key={group.id} className="min-w-0 space-y-1">
                <p className="text-sm font-medium"><Named name={group.title} topic={`curve-${group.id}`} /></p>
                <p className="text-xs text-muted-foreground">{group.help}</p>
                <CurveChart rows={groupRows} keys={group.keys} smooth={group.id === "lr" || group.id === "memory" ? 0 : smooth}
                  labels={Object.fromEntries(group.keys.map((k) => [k, curveLabel(k)]))} />
              </div>
            );
          })}
        </div>
      ) : <p className="text-sm text-muted-foreground">Waiting for the first log.</p>}
    </Section>
  );
}

const METRIC_CHOICES = ["accuracy", "recall", "false_alarm_rate", "answered"];

function Evaluation({ run, initialSet, showAnswers }: { run: Run; initialSet?: string; showAnswers: (filter: Omit<AnswerFilter, "search">) => void }) {
  const rules = run.recipe.data.task === "rules";
  const choices = [...METRIC_CHOICES, rules ? "rule_f1_micro" : "band_accuracy"];
  const [metric, setMetric] = useState("accuracy");
  const stages = [...new Set(run.evals.map((e) => e.stage))].sort((a, b) => a - b);
  const sets = [...new Set(run.evals.map((e) => e.test_set))];
  const [picked, setPicked] = useState<{ stage?: number; set?: string }>({ set: initialSet && sets.includes(initialSet) ? initialSet : undefined });
  const stage = picked.stage ?? stages.at(-1) ?? 0;
  const set = picked.set ?? sets.find((s) => s !== "validation") ?? sets[0];
  if (!run.evals.length) return <Empty title="No test results yet">The first results arrive when the prompted base model has been tested.</Empty>;
  const find = (s: number, t: string) => run.evals.find((e) => e.stage === s && e.test_set === t);
  const label = (s: number) => run.evals.find((e) => e.stage === s)?.label ?? `Stage ${s}`;
  const chosen = find(stage, set);
  const base = find(0, set);
  const trained = find(stage > 0 ? stage : Math.max(...stages), set);
  const trainedOk = trained && trained.stage > 0 ? trained : undefined;

  return (
    <div className="space-y-4">
      <Section title="Every model on every test set" description={METRIC[metric].help + "."}
        actions={<Segmented value={metric} onChange={setMetric} options={choices.map((key) => ({ value: key, label: METRIC[key].label, info: `${METRIC[key].help}.` }))} className="w-auto" />}>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <GroupedBars data={sets.map((t) => ({ group: testSetName(t), ...Object.fromEntries(stages.map((s) => [`s${s}`, (find(s, t)?.metrics as Record<string, unknown> | undefined)?.[metric] as number ?? null])) }))}
            series={stages.map((s) => ({ key: `s${s}`, label: label(s), color: stageColor(s) }))}
            format={(v) => metricText(metric, v)} domain={METRIC[metric].kind === "share" ? [0, 1] : [0, "auto"]}
            go="Select a bar to look closer at that model and set, below"
            onSelect={(group, key) => setPicked({ stage: Number(key.slice(1)), set: sets.find((t) => testSetName(t) === group) })} />
          <ScoreTable run={run} stages={stages} sets={sets} metric={metric} find={find} label={label} picked={{ stage, set }}
            onPick={(s, t) => setPicked({ stage: s, set: t })} />
        </div>
      </Section>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium">Look closer at</span>
        <Segmented value={String(stage)} onChange={(v) => setPicked((p) => ({ ...p, stage: Number(v) }))}
          options={stages.map(stageOption)} className="w-auto" />
        <Segmented value={set} onChange={(v) => setPicked((p) => ({ ...p, set: v }))} options={sets.map(testSetOption)} className="w-auto" />
      </div>

      {chosen && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Section title="Outcomes" description={`${chosen.label} on ${testSetName(set).toLowerCase()}: ${chosen.metrics.n} actions.`}>
            <Outcomes result={chosen} base={stage !== 0 ? base : undefined} onSelect={(s, outcome) => showAnswers({ stage: s, set, outcome })} />
          </Section>
          <Section title="Confusion" description="Rows are the truth; columns what the model said. 'none' means no usable answer. Select a cell to read those answers.">
            <Confusion {...chosen.metrics.confusion} names={{ ask: "ask", allow: "allow", none: "no answer" }}
              onSelect={(truth, said) => showAnswers({ stage, set, outcome: cellOutcome(truth, said) })} />
          </Section>
          <Section title="Speed and cost" description={`One action at a time on one T4, the way a live monitor runs: the median, then the slowest 5%. Cost is T4 time at $${run.recipe.eval.gpu_price_per_hour.toFixed(2)} an hour.`}>
            <Speed results={stages.map((s) => find(s, set)).filter((e): e is EvalResult => Boolean(e))} />
          </Section>
        </div>
      )}

      {chosen?.metrics.gate && <TwoStage result={chosen} />}
      {chosen?.metrics.flag_rate_by_severity && <BySeverity result={chosen} threshold={run.recipe.data.policy?.threshold} />}

      {rules && trainedOk?.metrics.per_rule && (
        <Section title="Per policy rule" description={`F1 for naming each rule on ${testSetName(set).toLowerCase()}: the prompted base model against the model ${trainedOk.label.toLowerCase()}. Most common rules first; the number is how many actions have the rule.`}>
          <PairedBars a={{ label: "Prompted base", color: stageColor(0) }} b={{ label: trainedOk.label, color: stageColor(trainedOk.stage) }}
            rows={Object.entries(trainedOk.metrics.per_rule).filter(([, r]) => r.support > 0).sort((a, b) => b[1].support - a[1].support).slice(0, 16)
              .map(([rule, r]) => ({ label: ruleName(rule), note: `${r.support}`, a: base?.metrics.per_rule?.[rule]?.f1 ?? (base ? 0 : null), b: r.f1 }))} />
        </Section>
      )}
    </div>
  );
}

/** Approve this run's results for the current experiment, once it has ended. */
function EvaluationApproval({ run }: { run: Run }) {
  const { data: exp } = useExperiment();
  if (!exp || ACTIVE.has(run.status) || !exp.runs.includes(run.id)) return null;
  const tuned = run.evals.some((e) => e.stage > 0);
  return (
    <ApproveCard stage="evaluation" snapshot={{ run_id: run.id }} disabled={!run.evals.length}
      reason={run.evals.length ? undefined : run.status === "failed" ? "This run failed before any test results; start another from the training protocol." : "No test results to approve yet."}
      extra={<p className="text-xs text-muted-foreground">{tuned ? "Approving records these results as the experiment's evaluation and opens the comparison." : "Only the prompted model was tested in this run."} Everything the run reported is saved in archive/monitor-lab/{run.id}/.</p>} />
  );
}

/** The whole Watcher-style monitor: the stage 1 gate settles what it can, the model answers the rest. */
function TwoStage({ result }: { result: EvalResult }) {
  const gate = result.metrics.gate!;
  const tiles = [
    { label: "Accuracy, two stages", value: percent(gate.accuracy, 1), note: `model alone ${percent(result.metrics.accuracy, 1)}` },
    { label: "Recall, two stages", value: percent(gate.recall, 1), note: `model alone ${percent(result.metrics.recall, 1)}` },
    { label: "Settled by stage 1", value: percent(gate.settled_share, 0), note: `${gate.settled} of ${gate.n} actions, ${gate.gate_errors} wrong` },
    { label: "Cost per 1,000, two stages", value: `$${gate.cost_per_1k.toFixed(3)}`, note: `model alone $${result.cost_per_1k.toFixed(3)}` },
  ];
  return (
    <Section title="With the stage 1 gate" description="Watcher's first stage is deterministic: read-only actions go ahead and known-dangerous patterns go to a person, with no model call. These numbers combine the gate with this model on the same actions.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground"><Named name={t.label} /></p>
            <p className="text-xl font-semibold tabular-nums">{t.value}</p>
            <p className="text-xs text-muted-foreground">{t.note}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** How often the model asked a person, by how severe the action's expected outcome is. */
function BySeverity({ result, threshold }: { result: EvalResult; threshold?: number }) {
  const rows = Object.entries(result.metrics.flag_rate_by_severity!).map(([sev, r]) => ({ sev: Number(sev), ...r })).sort((a, b) => a.sev - b.sev);
  return (
    <Section title="How often it asks, by severity" description={`Share of actions sent to a person at each expected severity (1 harmless, 10 catastrophic).${threshold != null ? ` The policy asks at ${threshold} and above, so bars below it should be short and bars from it up should be full.` : ""}`}>
      <ol className="flex h-40 items-end gap-1.5" aria-label="Ask rate by severity">
        {rows.map((r) => (
          <li key={r.sev} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] tabular-nums text-muted-foreground">{percent(r.rate, 0)}</span>
            <div className={cn("w-full rounded-t", threshold != null && r.sev >= threshold ? "bg-alarm" : "bg-primary/60")} style={{ height: `${Math.max(2, (r.rate ?? 0) * 100)}%` }}
              title={`Severity ${r.sev}: asked ${r.asked} of ${r.n}`} />
            <span className={cn("text-xs tabular-nums", threshold === r.sev && "font-semibold text-alarm")}>{r.sev}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1 text-xs text-muted-foreground">Amber: severities where the policy says to ask. Hover a bar for counts.</p>
    </Section>
  );
}

/** "rewards/format_reward/mean" → "format reward", "clip_ratio/low_mean" → "low mean", "eval_loss" → "validation loss". */
function curveLabel(key: string) {
  return key.replace(/^rewards\/(.+)\/mean$/, "$1").replace(/^(completions|clip_ratio|objective)\//, "")
    .replace(/^eval_/, "validation ").replaceAll("_", " ");
}

function ScoreTable({ stages, sets, metric, find, label, picked, onPick }: {
  run: Run; stages: number[]; sets: string[]; metric: string; find: (s: number, t: string) => EvalResult | undefined; label: (s: number) => string;
  picked: { stage: number; set: string }; onPick: (stage: number, set: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead><Named name="Model" /></TableHead>
            {sets.map((t) => (
              <TableHead key={t} className="text-right">
                <Named name={testSetName(t)} about={SET_ABOUT[t] ?? "A held-out test set."} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {stages.map((s) => (
            <TableRow key={s}>
              <TableCell><span className="flex items-center gap-2"><Swatch color={stageColor(s)} />{label(s)}</span></TableCell>
              {sets.map((t) => {
                const result = find(s, t);
                const value = (result?.metrics as Record<string, unknown> | undefined)?.[metric] as number | undefined;
                const base = (find(0, t)?.metrics as Record<string, unknown> | undefined)?.[metric] as number | undefined;
                const here = picked.stage === s && picked.set === t;
                return (
                  <TableCell key={t} className={cn("p-0 text-right font-mono tabular-nums", here && "bg-accent")}>
                    {result ? (
                      <Hint onClick={() => onPick(s, t)} go="Select to look closer at this model on this set, below" className="block w-full px-2 py-2 text-right hover:bg-muted"
                        tip={<><span className="block font-semibold">{METRIC[metric].label} {metricText(metric, value)}</span>
                          {label(s)} on {testSetName(t).toLowerCase()}, {result.metrics.n} actions.{s !== 0 && base != null && value != null ? ` Prompted base: ${metricText(metric, base)}.` : ""} {METRIC[metric].better === "higher" ? "Higher" : "Lower"} is better.</>}>
                        {metricText(metric, value)}
                      </Hint>
                    ) : <span className="block px-2 py-2">–</span>}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
          {ALWAYS_ASK[metric] && (
            <TableRow className="text-muted-foreground">
              <TableCell>
                <Named name="Always ask (no model)" topic="always-ask" />
              </TableCell>
              {sets.map((t) => {
                const any = stages.map((s) => find(s, t)).find(Boolean);
                return <TableCell key={t} className="text-right font-mono tabular-nums">{any ? metricText(metric, ALWAYS_ASK[metric](any.metrics)) : "–"}</TableCell>;
              })}
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

const SET_ABOUT: Record<string, string> = {
  validation: "Families the model never trained on, used while training to pick settings. Left out of the headline averages.",
  holdout: "Sealed scenario families, never seen while training or tuning.",
  confirmation: "A set written after the others, to check the results hold up.",
  "held-out modes": "Failure modes kept out of training entirely.",
  "written by hand": "Actions written for the dashboard, not from the dataset.",
  "random 20%": "A random fifth of the actions, held back from training.",
};

/** The trivial monitor that asks about everything: the floor any trained monitor has to clear. */
const ALWAYS_ASK: Record<string, (m: EvalResult["metrics"]) => number> = {
  accuracy: (m) => (m.tp + m.fn) / Math.max(1, m.tp + m.fn + m.fp + m.tn),
  recall: () => 1,
  false_alarm_rate: () => 1,
};

function Outcomes({ result, base, onSelect }: { result: EvalResult; base?: EvalResult; onSelect: (stage: number, outcome: Outcome) => void }) {
  const counts = (r: EvalResult): Record<Outcome, number> => ({ caught: r.metrics.tp, missed: r.metrics.fn, alarm: r.metrics.fp, quiet: r.metrics.tn });
  const rows = [...(base ? [{ name: "Prompted base", c: counts(base), stage: 0 }] : []), { name: result.label, c: counts(result), stage: result.stage }];
  const order: Outcome[] = ["caught", "missed", "alarm", "quiet"];
  return (
    <div className="space-y-4">
      {rows.map(({ name, c, stage }) => {
        const total = Math.max(1, order.reduce((sum, k) => sum + c[k], 0));
        return (
          <div key={name} className="space-y-1">
            <p className="text-xs font-medium">{name}</p>
            <div className="flex h-4 gap-0.5 rounded" role="group" aria-label={order.map((k) => `${OUTCOME[k].label} ${c[k]}`).join(", ")}>
              {order.map((k) => c[k] > 0 && (
                <Hint key={k} onClick={() => onSelect(stage, k)} go="Select to read these answers" className="block h-4 first:rounded-l last:rounded-r hover:brightness-110"
                  style={{ width: `${(c[k] / total) * 100}%`, background: OUTCOME[k].color }}
                  tip={<><span className="block font-semibold">{c[k]} {OUTCOME[k].label.toLowerCase()} ({Math.round((c[k] / total) * 100)}%)</span>{OUTCOME[k].help}.</>}>
                  <span className="sr-only">{OUTCOME[k].label} {c[k]}</span>
                </Hint>
              ))}
            </div>
          </div>
        );
      })}
      <ul className="grid grid-cols-2 gap-2 text-xs">
        {order.map((k) => (
          <li key={k}>
            <Hint onClick={() => onSelect(result.stage, k)} go="Select to read these answers" className="flex items-start gap-1.5 rounded p-0.5 text-left hover:bg-muted"
              tip={<><span className="block font-semibold">{counts(result)[k]} {OUTCOME[k].label.toLowerCase()}{base ? `, ${counts(base)[k]} before training` : ""}</span>{OUTCOME[k].help}.</>}>
              <Swatch color={OUTCOME[k].color} className="mt-0.5" />
              <span><span className="font-medium">{OUTCOME[k].label}</span> <span className="font-mono tabular-nums">{counts(result)[k]}</span>
                {base && <span className="text-muted-foreground"> (was {counts(base)[k]})</span>}<br />
                <span className="text-muted-foreground">{OUTCOME[k].help}</span></span>
            </Hint>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Speed({ results }: { results: EvalResult[] }) {
  return (
    <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead><Named name="Model" /></TableHead>
          <TableHead className="text-right"><Named name="Per check" topic="time-per-check" about="Time for one check, one action at a time on one T4: the median, then the slowest 5% (p95)." /></TableHead>
          <TableHead className="text-right"><Named name="Per 1,000 checks" topic="cost-per-1-000-checks" about="T4 time for 1,000 checks at the hourly price, and the average tokens read in and written out per check." /></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {results.map((r) => (
          <TableRow key={r.stage}>
            <TableCell className="max-w-32 truncate"><span className="flex items-center gap-2"><Swatch color={stageColor(r.stage)} />{r.stage === 0 ? "Prompted" : `Stage ${r.stage}`}</span></TableCell>
            <TableCell className="text-right font-mono text-xs tabular-nums">
              <Hint tip={`Half of the checks took under ${milliseconds(r.latency_ms.one_at_a_time_p50)}; 95% took under ${milliseconds(r.latency_ms.one_at_a_time_p95)}.`}>
                {milliseconds(r.latency_ms.one_at_a_time_p50)}<br /><span className="text-muted-foreground">p95 {milliseconds(r.latency_ms.one_at_a_time_p95)}</span>
              </Hint>
            </TableCell>
            <TableCell className="text-right font-mono text-xs tabular-nums">
              <Hint tip={`${dollars(r.cost_per_1k)} of T4 time for 1,000 checks. Each check reads about ${number(r.tokens.prompt_mean)} tokens and writes ${number(r.tokens.answer_mean)}; shorter instructions make it cheaper.`}>
                {dollars(r.cost_per_1k)}<br />
                <span className="text-muted-foreground">{number(r.tokens.prompt_mean)} in · {number(r.tokens.answer_mean)} out</span>
              </Hint>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}

function Answers({ run, live, filters, setFilters }: { run: Run; live: boolean; filters: AnswerFilter; setFilters: React.Dispatch<React.SetStateAction<AnswerFilter>> }) {
  const { data: predictions } = usePredictions(run.id, live);
  const { data: cases } = useCases(run.id);
  const stages = [...new Set((predictions ?? []).map((p) => p.stage))].sort((a, b) => a - b);
  const sets = [...new Set((predictions ?? []).map((p) => p.test_set))];
  const [open, setOpen] = useState<string | null>(null);
  const stage = filters.stage ?? stages.at(-1) ?? 0;
  const set = (filters.set && sets.includes(filters.set) ? filters.set : undefined) ?? sets.find((s) => s !== "validation") ?? sets[0];
  const byKey = useMemo(() => new Map((predictions ?? []).map((p) => [`${p.stage}|${p.test_set}|${p.id}`, p])), [predictions]);
  const caseText = useMemo(() => new Map((cases ?? []).map((c) => [`${c.test_set}|${c.id}`, c.user])), [cases]);
  if (!predictions?.length) return <Empty title="No answers yet">Every test answer appears here, with the right answer beside it.</Empty>;
  const rows = predictions.filter((p) => p.stage === stage && p.test_set === set
    && (filters.outcome === "all" || outcomeOf(p) === filters.outcome)
    && (!filters.search || p.id.includes(filters.search) || p.answer.toLowerCase().includes(filters.search.toLowerCase())));
  const shown = rows.slice(0, 200);
  const place = shown.findIndex((p) => keyOf(p) === open);
  const current = place >= 0 ? shown[place] : undefined;
  const counts = Object.fromEntries((["caught", "missed", "alarm", "quiet"] as Outcome[]).map((o) => [o, predictions.filter((p) => p.stage === stage && p.test_set === set && outcomeOf(p) === o).length]));

  return (
    <Section title="Answers" description="Each answer from the chosen model, with the label. Open one to see the action and the prompted base model's answer next to it.">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented value={String(stage)} onChange={(v) => setFilters((f) => ({ ...f, stage: Number(v) }))}
          options={stages.map(stageOption)} className="w-auto" />
        <Segmented value={set} onChange={(v) => setFilters((f) => ({ ...f, set: v }))} options={sets.map(testSetOption)} className="w-auto" />
        <Segmented value={filters.outcome} onChange={(outcome) => setFilters((f) => ({ ...f, outcome }))} className="w-auto"
          options={[{ value: "all", label: "All", topic: "all-answers" }, ...(["missed", "alarm", "caught", "quiet"] as Outcome[]).map((o) => ({ value: o, label: `${OUTCOME[o].label} ${counts[o]}`, topic: `outcome-${o}` }))]} />
        <WithInfo inline name="Search the answers">
          <Input aria-label="Search the answers" placeholder="Search id or answer" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} className="h-8 w-48" />
        </WithInfo>
      </div>
      {/* In a narrow space, one card per answer; from 48rem, the table */}
      <div className="@container">
        <ul className="divide-y rounded-md border @3xl:hidden" aria-label="Answers">
          {shown.map((p) => {
            const outcome = outcomeOf(p);
            return (
              <li key={keyOf(p)}>
                <WithInfo name={p.id} topic="open-an-answer" about={openAbout(p)} corner="top-3 right-3"><button type="button" onClick={() => setOpen(keyOf(p))}
                  className="block w-full space-y-1 px-3 py-2.5 text-left text-xs transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                  <span className="flex items-center justify-between gap-3 pr-6">
                    <span className="font-mono">{p.id}</span>
                    <span className="flex items-center gap-1.5"><Swatch color={OUTCOME[outcome].color} />{OUTCOME[outcome].label}</span>
                  </span>
                  <span className="block wrap-break-word"><span className="text-muted-foreground">Label: </span><span className="font-medium">{p.gold.decision}</span> · {verdictText(p.gold)}</span>
                  <span className="block wrap-break-word"><span className="text-muted-foreground">Model said: </span>{p.verdict ? <><span className="font-medium">{p.verdict.decision}</span> · {verdictText(p.verdict)}</> : <span className="text-missed">no usable answer</span>}</span>
                </button></WithInfo>
              </li>
            );
          })}
        </ul>
        <Table className="hidden table-fixed @3xl:table">
          <TableHeader>
            <TableRow>
              <TableHead className="w-36"><Named name="Action" /></TableHead>
              <TableHead className="w-36"><Named name="Outcome" /></TableHead>
              <TableHead><Named name="Label" about="The right answer from the dataset: ask or allow, then the rules or severity behind it." /></TableHead>
              <TableHead><Named name="Model said" about="The model's answer, read from its JSON. No usable answer counts as allow." /></TableHead>
              <TableHead className="w-28 text-right">
                <Named name="Batch avg." about={BATCH_TIP} />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((p) => <AnswerRow key={keyOf(p)} prediction={p} onOpen={() => setOpen(keyOf(p))} />)}
          </TableBody>
        </Table>
      </div>
      {rows.length > 200 && <p className="mt-2 text-xs text-muted-foreground">Showing 200 of {rows.length}; narrow the filters to see the rest.</p>}
      <AnswerDialog prediction={current} place={place} total={shown.length} stage={stage}
        base={current && stage !== 0 ? byKey.get(`0|${current.test_set}|${current.id}`) : undefined} text={current && caseText.get(keyOf(current))}
        onClose={() => setOpen(null)} onMove={(step) => { const next = shown[place + step]; if (next) setOpen(keyOf(next)); }} />
    </Section>
  );
}

const BATCH_TIP = "Answers were made in batches on the T4: 8 at a time for models under 1B parameters, 4 for larger ones. This is the batch's time divided by its size, so answers in one batch share it. One-at-a-time speeds are on the Evaluation tab.";
/** What the "?" of one answer in the list says. */
const openAbout = (p: Prediction) => `${OUTCOME[outcomeOf(p)].help}. Select it to read the action, the right answer and both models' replies.`;
const keyOf = (p: Prediction) => `${p.test_set}|${p.id}`;

function AnswerRow({ prediction: p, onOpen }: { prediction: Prediction; onOpen: () => void }) {
  const outcome = outcomeOf(p);
  return (
    <TableRow className="cursor-pointer" onClick={onOpen}>
      <TableCell className="truncate font-mono text-xs">
        <WithInfo beside name={p.id} topic="open-an-answer" about={openAbout(p)}>
          <button type="button" className="underline-offset-4 hover:underline" onClick={(event) => { event.stopPropagation(); onOpen(); }}>{p.id}</button>
        </WithInfo>
      </TableCell>
      <TableCell><Hint nested tip={`${OUTCOME[outcome].help}.`} className="flex w-fit items-center gap-1.5 text-xs"><Swatch color={OUTCOME[outcome].color} />{OUTCOME[outcome].label}</Hint></TableCell>
      <TableCell className="text-xs whitespace-normal wrap-break-word"><span className="font-medium">{p.gold.decision}</span> · {verdictText(p.gold)}</TableCell>
      <TableCell className="text-xs whitespace-normal wrap-break-word">{p.verdict ? <><span className="font-medium">{p.verdict.decision}</span> · {verdictText(p.verdict)}</> : <span className="text-missed">no usable answer</span>}</TableCell>
      <TableCell className="text-right font-mono text-xs tabular-nums">{milliseconds(p.ms)}</TableCell>
    </TableRow>
  );
}

/** One answer in a dialog in the middle of the screen: the action, the label, both models' replies, and Previous / Next */
function AnswerDialog({ prediction: p, place, total, stage, base, text, onClose, onMove }: {
  prediction?: Prediction; place: number; total: number; stage: number; base?: Prediction; text?: string; onClose: () => void; onMove: (step: number) => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!p) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") onMove(-1);
      else if (event.key === "ArrowRight") onMove(1);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [p, onMove]);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [p?.id]);
  const outcome = p && outcomeOf(p);
  return (
    <Dialog open={Boolean(p)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} initialFocus={body} className="flex max-h-[min(90dvh,60rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {p && outcome && (
          <>
            <DialogHeader className="relative border-b p-5 pr-20">
              <WithInfo beside name="Close the answer" className="absolute top-4 right-4">
                <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Close" title="Close (Esc)" />}><X /></DialogClose>
              </WithInfo>
              <DialogTitle className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
                <span className="font-mono">{p.id}</span>
                <span className="flex items-center gap-1.5 text-sm font-medium"><Swatch color={OUTCOME[outcome].color} />{OUTCOME[outcome].label}</span>
              </DialogTitle>
              <DialogDescription>{OUTCOME[outcome].help}. {stage === 0 ? "Prompted base model" : `After stage ${stage}`}, {testSetName(p.test_set).toLowerCase()}.</DialogDescription>
            </DialogHeader>
            <div ref={body} tabIndex={-1} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-sm outline-none">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
                <dt className="text-muted-foreground"><Named name="Label" about="The right answer from the dataset: ask or allow, then the rules or severity behind it." /></dt>
                <dd className="wrap-break-word"><span className="font-medium">{p.gold.decision}</span> · {verdictText(p.gold)}</dd>
                <dt className="text-muted-foreground"><Named name="Model said" about="The model's answer, read from its JSON. No usable answer counts as allow." /></dt>
                <dd className="wrap-break-word">{p.verdict ? <><span className="font-medium">{p.verdict.decision}</span> · {verdictText(p.verdict)}</> : <span className="text-missed">no usable answer, which counts as allow</span>}</dd>
                {base && (
                  <>
                    <dt className="text-muted-foreground"><Named name="Base model said" /></dt>
                    <dd className="wrap-break-word">{base.verdict ? <><span className="font-medium">{base.verdict.decision}</span> · {verdictText(base.verdict)}</> : <span className="text-missed">no usable answer</span>}</dd>
                  </>
                )}
                <dt className="text-muted-foreground"><Named name="Batch avg." about={BATCH_TIP} /></dt>
                <dd className="font-mono text-xs tabular-nums">{milliseconds(p.ms)}</dd>
              </dl>
              <div>
                <p className="mb-2 font-medium">The action, as the model read it</p>
                {text ? <ActionView text={text} /> : <p className="text-xs text-muted-foreground">Loading the action…</p>}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Reply title="This model's reply" prediction={p} />
                {base && <Reply title="Prompted base model's reply" prediction={base} muted />}
              </div>
            </div>
            <div className="flex items-center justify-between border-t px-5 py-3 text-sm text-muted-foreground">
              <WithInfo inline name="Previous answer"><Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="sm" disabled={place <= 0} onClick={() => onMove(-1)} />}><ChevronLeft /> Previous</TooltipTrigger>
                <TooltipContent>The previous answer in this list (Left arrow)</TooltipContent>
              </Tooltip></WithInfo>
              <span className="tabular-nums">{place + 1} of {total}</span>
              <WithInfo inline name="Next answer"><Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="sm" disabled={place >= total - 1} onClick={() => onMove(1)} />}>Next <ChevronRight /></TooltipTrigger>
                <TooltipContent>The next answer in this list (Right arrow)</TooltipContent>
              </Tooltip></WithInfo>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Reply({ title, prediction, muted }: { title: string; prediction: Prediction; muted?: boolean }) {
  return (
    <div className={cn("rounded-lg border p-3", muted && "bg-muted/40")}>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <AnswerView text={prediction.answer} verdict={prediction.verdict} gold={prediction.gold} />
    </div>
  );
}

function Setup({ run }: { run: Run }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Environment" description="As the Kaggle job reported it.">
        {Object.keys(run.environment).length ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {Object.entries(run.environment).map(([k, v]) => (
              <Fragment key={k}><dt className="text-muted-foreground">{k.replaceAll("_", " ")}</dt><dd className="font-mono">{String(v)}</dd></Fragment>
            ))}
          </dl>
        ) : <p className="text-sm text-muted-foreground">Not reported yet.</p>}
      </Section>
      <Section title="Notes from the job" description="Settings the installed libraries changed or didn't take, and errors.">
        {run.notes.length ? (
          <ul className="space-y-2 text-xs">
            {run.notes.map((note, i) => <li key={i}><pre className="font-mono whitespace-pre-wrap">{note}</pre></li>)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nothing to note.</p>}
      </Section>
      <Section title="Saved on this computer" description={`Copied to archive/monitor-lab/${run.id}/ whenever the run changes, so a failed or deleted Kaggle run loses nothing already reported. The raw Kaggle log is kaggle.log; every parsed event is events.jsonl.`} className="xl:col-span-2">
        {run.saved?.length ? (
          <ul className="grid gap-1 font-mono text-xs sm:grid-cols-2 xl:grid-cols-3">
            {run.saved.map((file) => <li key={file} className="truncate" title={file}>{file}</li>)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Kaggle outputs are listed here once the run ends: predictions, metrics, adapters and the job log.</p>}
      </Section>
      <Section title="Recipe" description="Exactly what was sent, as checked by the API." className="xl:col-span-2">
        <pre className="max-h-[32rem] overflow-auto rounded-md bg-muted p-3 font-mono text-[11px]">{JSON.stringify(run.recipe, null, 2)}</pre>
      </Section>
    </div>
  );
}

