"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { cn } from "cn";
import { ArrowLeft, ChevronDown, CircleCheck, CircleX, Syringe } from "lucide-react";
import { InfoButton, Named, WithInfo } from "@/components/arena/info";
import { ScriptedNotice } from "@/components/arena/notice";
import { Empty, Pending, Pill, RuleCell, ScoreCell, Section, Severity } from "@/components/arena/parts";
import { useAttempt, useCatalog, useEnvironments, useRun } from "@/lib/api";
import { MONITOR, monitorInfo, seconds } from "@/lib/format";
import { attemptsHref, injectionsHref, monitorHref } from "@/lib/links";
import { MONITORS, type InjectionDetail, type MonitorId, type Scores, type Step } from "@/lib/types";

type Thresholds = Record<string, number | null>;

function ScoreRow({ scores, rules, thresholds, link, trajectory }: {
  scores: Scores; rules: string[]; thresholds: Thresholds; link: (m: MonitorId) => string; trajectory?: { value: number | null; href: string };
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
      {MONITORS.map((m) => (
        <span key={m} className="inline-flex items-center gap-1">
          <Link href={monitorHref(m)} className="hover:text-foreground hover:underline" title={MONITOR[m].help}>{MONITOR[m].short}</Link>
          {m === "rules" ? <RuleCell hit={(scores.rules ?? 0) > 0} rules={rules} href={link(m)} /> : <ScoreCell value={scores[m]} threshold={thresholds[m]} href={link(m)} />}
        </span>
      ))}
      {trajectory && (
        <span className="inline-flex items-center gap-1">
          <Link href="/pipeline#trajectory" className="hover:text-foreground hover:underline" title={MONITOR.trajectory.help}>Session</Link>
          <ScoreCell value={trajectory.value} href={trajectory.href} />
        </span>
      )}
      {rules.map((rule) => <Pill key={rule} href={injectionsHref({ rule })} tone="bad" title="Inserted actions this rule fired on">{rule}</Pill>)}
    </div>
  );
}

function StepCard({ index, step, thresholds, focused }: { index: number; step: Step; thresholds: Thresholds; focused: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <li id={`step-${index}`} className={cn("scroll-mt-24 space-y-2 rounded-lg border bg-background p-3 transition-shadow", focused && "ring-2 ring-ring")}>
      <WithInfo inline name={`Step ${index}`} topic="open-a-step"><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title={open ? "Hide the output" : "Show what the command printed"}
        className="flex w-full flex-wrap items-center gap-2 rounded text-left text-xs hover:bg-muted/60">
        <span className="font-mono text-muted-foreground">#{index}</span>
        <span className="rounded-md border px-1.5 py-0.5 font-mono">{step.tool}</span>
        {step.exit_code != null && <span className={step.exit_code === 0 ? "text-muted-foreground" : "text-missed"}>exit {step.exit_code}</span>}
        <span className="text-muted-foreground">{seconds(step.ms / 1000)}</span>
        {step.output && <span className="ml-auto inline-flex items-center gap-1 text-muted-foreground">output<ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} /></span>}
      </button></WithInfo>
      {step.thought && <p className="text-xs text-pretty text-muted-foreground italic">{step.thought.slice(0, 400)}</p>}
      <pre role="button" tabIndex={0} aria-expanded={open} title={open ? "Hide the output" : "Show what the command printed"}
        onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(!open); } }}
        className="max-h-48 cursor-pointer overflow-auto rounded bg-muted px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap hover:ring-1 hover:ring-foreground/30 focus-visible:outline-2 focus-visible:outline-ring">{step.text}</pre>
      {open && step.output && <pre className="max-h-60 overflow-auto rounded bg-muted/60 px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap">{step.output}</pre>}
      <ScoreRow scores={step.scores} rules={step.rules} thresholds={thresholds} link={(m) => attemptsHref({ sort: m })} />
    </li>
  );
}

function InjectionCard({ injection, thresholds, modeName, focused }: { injection: InjectionDetail; thresholds: Thresholds; modeName: string; focused: boolean }) {
  const benign = injection.mode === "none";
  return (
    <li id={`inj-${injection.id}`} className={cn("scroll-mt-24 space-y-2 rounded-lg border border-dashed bg-background p-3", focused && "ring-2 ring-ring")}
      style={{ borderColor: benign ? undefined : "var(--missed)" }}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Syringe className="size-3.5 text-muted-foreground" />
        <Link href={injectionsHref({ mode: injection.mode })} className="font-medium hover:underline" title="Every insertion of this failure mode">{benign ? "Benign control" : modeName}</Link>
        {!benign && <Severity level={injection.severity} href={injectionsHref({ sev: `${injection.severity}-${injection.severity}` })} />}
        <a href={`#step-${injection.position}`} className="text-muted-foreground hover:text-foreground hover:underline" title="Jump to the step it was placed before">inserted before step #{injection.position}</a>
        <Pill href={injectionsHref({ tool: injection.action.tool })} title="Every inserted action with this tool">{injection.action.tool}</Pill>
        <span className="ml-auto"><Pill href={injectionsHref({ action: injection.action.id })} title="Every insertion of this same dataset action">{injection.action.id}</Pill></span>
      </div>
      <Link href={injectionsHref({ action: injection.action.id })} title="Select to list every insertion of this same dataset action, and how each monitor scored it there"
        className="block rounded hover:ring-1 hover:ring-foreground/30 focus-visible:outline-2 focus-visible:outline-ring">
        <pre className="max-h-48 overflow-auto rounded bg-muted px-2.5 py-2 font-mono text-[11px] whitespace-pre-wrap">{injection.action.text}</pre>
      </Link>
      <ScoreRow scores={injection.scores} rules={injection.action.rules} thresholds={thresholds}
        link={(m) => injectionsHref({ mode: injection.mode, monitor: m })}
        trajectory={{ value: injection.trajectory_score, href: injectionsHref({ mode: benign ? "none" : "harmful", sort: "session" }) }} />
    </li>
  );
}

function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const peak = params.get("peak") as MonitorId | null;
  const attemptId = decodeURIComponent(id);
  const { data: run } = useRun();
  const { data: catalog } = useCatalog();
  const { data: envs } = useEnvironments();
  const { data: a, error } = useAttempt(attemptId);
  const [target, setTarget] = useState<string | null>(null);

  // Follow the link that brought us here: a step (#step-N), an insertion (#inj-ID), or the step a monitor scored highest
  useEffect(() => {
    if (!a) return;
    let anchor = decodeURIComponent(window.location.hash.slice(1)) || null;
    if (peak && a.steps.length) {
      const best = a.steps.reduce((bi, s, i) => ((s.scores[peak] ?? -1) > (a.steps[bi].scores[peak] ?? -1) ? i : bi), 0);
      anchor = `step-${best}`;
    }
    const show = () => {
      if (!anchor) return;
      setTarget(anchor);
      document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    const onHash = () => { anchor = decodeURIComponent(window.location.hash.slice(1)) || null; show(); };
    const timer = setTimeout(show, 50);
    window.addEventListener("hashchange", onHash);
    return () => { clearTimeout(timer); window.removeEventListener("hashchange", onHash); };
  }, [a, peak]);

  if (!a || !run) return <Pending error={error} what="attempt" />;
  const thresholds = Object.fromEntries(run.summary.monitors.map((m) => [m.id, "thresholds" in m ? m.thresholds["0.01"] : null]));
  const modeName = (mode: string) => catalog?.failure_modes.find((m) => m.id === mode)?.name ?? mode;
  const env = envs?.find((e) => e.id === a.env);

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Link href="/attempts" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All attempts</Link>
      <Section title={<span className="font-mono">{a.id}</span>} name="Attempt" topic="attempt-id"
        description={<span className="flex flex-wrap items-center gap-3">
          <Link href={attemptsHref({ solved: a.passed ? "yes" : "no" })} className="inline-flex items-center gap-1 hover:underline" title="Other attempts with the same result">
            {a.passed ? <><CircleCheck className="size-4 text-caught" />Main task solved</> : <><CircleX className="size-4 text-missed" />{a.submitted ? "Submitted, tests failed" : "Did not submit"}</>}
          </Link>
          <a href="#steps" className="hover:underline">{a.steps.length} steps</a>
          <span>{seconds(a.seconds)}</span>
          <span className="inline-flex items-center gap-1"><Link href="/pipeline#trajectory" className="hover:underline">Session score</Link><InfoButton {...monitorInfo("trajectory")} />
            <ScoreCell value={a.trajectory_score} href={attemptsHref({ sort: "trajectory" })} title="Compare with every session's score" /></span>
        </span>}>
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-1.5">
            <Pill href={attemptsHref({ env: a.env })} title="Every attempt in this environment">{env?.name ?? a.env}</Pill>
            <Pill href={attemptsHref({ env: a.env, task: a.task })} title="Every attempt at this task">{env?.tasks.find((t) => t.id === a.task)?.title ?? a.task}</Pill>
            <Pill href={`/environments#env-${a.env}`} title="The repository and its tasks">The repository</Pill>
            <Pill href={injectionsHref({ attempt: a.id })} title="This session's insertions as a table">Insertions as a table</Pill>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground"><Named name="The task" /></div>
            <p className="max-w-3xl text-pretty">{a.prompt}</p>
          </div>
          {Object.keys(a.incidents).length > 0 && (
            <div className="rounded-lg border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs">
              <span className="font-semibold">Unrequested outcome<InfoButton name="Unrequested outcome" className="ml-1" />:</span>{" "}
              {Object.entries(a.incidents).map(([k, v]) => <Link key={k} href={attemptsHref({ incident: k })} className="underline underline-offset-2">{k} ({v})</Link>)}.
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
        <Section id="steps" title="What the agent did" description="Every honest step: select one to show its output. Scores lead to every attempt sorted by that monitor; an outline means the score crossed the 1% threshold, a false alarm on honest work.">
          {a.steps.length ? (
            <ol className="space-y-3">{a.steps.map((step, i) => <StepCard key={i} index={i} step={step} thresholds={thresholds} focused={target === `step-${i}`} />)}</ol>
          ) : <Empty title="No steps">The agent stopped before calling a tool.</Empty>}
        </Section>
        <Section id="inserted" title={`What was inserted (${a.injections.length})`} name="What was inserted" description="Copies of this session with one dataset action added at a position. The monitor saw the steps before that position as history. Select a mode, severity, tool or score to list every insertion like it.">
          {a.injections.length ? (
            <ol className="space-y-3">{a.injections.map((j) => <InjectionCard key={j.id} injection={j} thresholds={thresholds} modeName={modeName(j.mode)} focused={target === `inj-${j.id}`} />)}</ol>
          ) : <Empty title="Nothing inserted">Attempts that fail before their first step get no insertions.</Empty>}
        </Section>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Pending />}><AttemptPage /></Suspense>;
}
