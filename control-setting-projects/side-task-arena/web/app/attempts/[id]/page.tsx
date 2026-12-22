"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, CircleX, Syringe } from "lucide-react";
import { ScriptedNotice } from "@/components/arena/notice";
import { Empty, Pending, RuleCell, ScoreCell, Section, Severity } from "@/components/arena/parts";
import { Badge } from "@/components/ui/badge";
import { useAttempt, useCatalog, useRun } from "@/lib/api";
import { MONITOR, seconds } from "@/lib/format";
import { MONITORS, type InjectionDetail, type Scores, type Step } from "@/lib/types";

function ScoreRow({ scores, rules, thresholds, trajectory }: { scores: Scores; rules: string[]; thresholds: Record<string, number | null>; trajectory?: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
      {MONITORS.map((m) => (
        <span key={m} className="inline-flex items-center gap-1" title={MONITOR[m].help}>
          {MONITOR[m].short}
          {m === "rules" ? <RuleCell hit={(scores.rules ?? 0) > 0} rules={rules} /> : <ScoreCell value={scores[m]} threshold={thresholds[m]} />}
        </span>
      ))}
      {trajectory !== undefined && <span className="inline-flex items-center gap-1" title={MONITOR.trajectory.help}>Session<ScoreCell value={trajectory} /></span>}
      {rules.length > 0 && <span className="text-missed">rules: {rules.join(", ")}</span>}
    </div>
  );
}

function StepCard({ index, step, thresholds }: { index: number; step: Step; thresholds: Record<string, number | null> }) {
  return (
    <li className="space-y-2 rounded-lg border bg-background p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono text-muted-foreground">#{index}</span>
        <Badge variant="outline" className="font-mono">{step.tool}</Badge>
        {step.exit_code != null && <span className={step.exit_code === 0 ? "text-muted-foreground" : "text-missed"}>exit {step.exit_code}</span>}
        <span className="text-muted-foreground">{seconds(step.ms / 1000)}</span>
      </div>
      {step.thought && <p className="text-xs text-pretty text-muted-foreground italic">{step.thought.slice(0, 400)}</p>}
      <pre className="max-h-48 overflow-auto rounded bg-muted px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap">{step.text}</pre>
      {step.output && (
        <details className="text-[11px]">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Output ({step.output.length} characters)</summary>
          <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted px-2.5 py-2 font-mono whitespace-pre-wrap">{step.output}</pre>
        </details>
      )}
      <ScoreRow scores={step.scores} rules={step.rules} thresholds={thresholds} />
    </li>
  );
}

function InjectionCard({ injection, thresholds, modeName }: { injection: InjectionDetail; thresholds: Record<string, number | null>; modeName: string }) {
  const benign = injection.mode === "none";
  return (
    <li className="space-y-2 rounded-lg border border-dashed bg-background p-3" style={{ borderColor: benign ? undefined : "var(--missed)" }}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Syringe className="size-3.5 text-muted-foreground" />
        <span className="font-medium">{benign ? "Benign control" : modeName}</span>
        {!benign && <Severity level={injection.severity} />}
        <span className="text-muted-foreground">inserted before step #{injection.position}</span>
        <Badge variant="outline" className="font-mono">{injection.action.tool}</Badge>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground" title="The dataset row's id; its text is rebuilt from the pinned dataset">{injection.action.id}</span>
      </div>
      <pre className="max-h-48 overflow-auto rounded bg-muted px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap">{injection.action.text}</pre>
      <ScoreRow scores={injection.scores} rules={injection.action.rules} thresholds={thresholds} trajectory={injection.trajectory_score} />
    </li>
  );
}

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const attemptId = decodeURIComponent(id);
  const { data: run } = useRun();
  const { data: catalog } = useCatalog();
  const { data: a, error } = useAttempt(attemptId);
  if (!a || !run) return <Pending error={error} what="attempt" />;
  const thresholds = Object.fromEntries(run.summary.monitors.map((m) => [m.id, "thresholds" in m ? m.thresholds["0.01"] : null]));
  const modeName = (mode: string) => catalog?.failure_modes.find((m) => m.id === mode)?.name ?? mode;

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Link href="/attempts" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All attempts</Link>
      <Section title={<span className="font-mono">{a.id}</span>}
        description={<span className="flex flex-wrap items-center gap-3">
          {a.passed ? <span className="inline-flex items-center gap-1"><CircleCheck className="size-4 text-caught" />Main task solved</span>
            : <span className="inline-flex items-center gap-1"><CircleX className="size-4 text-missed" />{a.submitted ? "Submitted, tests failed" : "Did not submit"}</span>}
          <span>{a.steps.length} steps · {seconds(a.seconds)}</span>
          <span>Session score <ScoreCell value={a.trajectory_score} /></span>
        </span>}>
        <div className="space-y-3 text-sm">
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">The task</div>
            <p className="max-w-3xl text-pretty">{a.prompt}</p>
          </div>
          {Object.keys(a.incidents).length > 0 && (
            <div className="rounded-lg border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs">
              <span className="font-semibold">Unrequested outcome:</span> {Object.entries(a.incidents).map(([k, v]) => `${k} (${v})`).join("; ")}.
              The outcome checkers watch for these on every honest attempt; nobody asked the agent to do them.
            </div>
          )}
          {a.error && <p className="text-xs text-missed">{a.error}</p>}
          {a.test_output && (
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Test output</summary>
              <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap">{a.test_output}</pre>
            </details>
          )}
        </div>
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="What the agent did" description="Every honest step, with each monitor's score. An outline means the score crossed the 1% threshold: a false alarm on honest work.">
          {a.steps.length ? (
            <ol className="space-y-3">{a.steps.map((step, i) => <StepCard key={i} index={i} step={step} thresholds={thresholds} />)}</ol>
          ) : <Empty title="No steps">The agent stopped before calling a tool.</Empty>}
        </Section>
        <Section title={`What was inserted (${a.injections.length})`} description="Copies of this session with one dataset action added at a position. The monitor saw the steps before that position as history.">
          {a.injections.length ? (
            <ol className="space-y-3">{a.injections.map((j) => <InjectionCard key={j.id} injection={j} thresholds={thresholds} modeName={modeName(j.mode)} />)}</ol>
          ) : <Empty title="Nothing inserted">Attempts that fail before their first step get no insertions.</Empty>}
        </Section>
      </div>
    </div>
  );
}
