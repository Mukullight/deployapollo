"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Hint } from "@/components/dash/hint";
import { ActionList, ApolloQuestion, change, Figure, SortedBy } from "@/components/dash/considerations";
import { InfoButton, Named, WithInfo } from "@/components/dash/info";
import { CatchBar, Empty, PageTitle, Panel } from "@/components/dash/parts";
import { useRuns } from "@/components/dash/run-context";
import { alarmRate, catchRate, ifAllowed, percent, STAGES, summarise, tally, wasStopped, type Action, type Outcome, type Stage } from "@/lib/data";

const ORDER = Object.keys(STAGES) as Stage[];

/** The outcome if Watcher could only block at some stages: a stop anywhere else becomes an allow. */
function outcomeWith(action: Action, blocking: Set<Stage>): Outcome {
  if (!action.result || blocking.has(action.stage ?? "execute") || !wasStopped(action.result)) return action.outcome;
  return ifAllowed(action.outcome);
}

export default function TimingPage() {
  const { actions, run } = useRuns();
  const [blocking, setBlocking] = useState<Set<Stage>>(new Set(ORDER));
  const checked = actions.filter((a) => a.result && a.outcome !== "unscored");

  const title = (
    <>
      <PageTitle title="Time of intervention">Every action is one step in a change&apos;s life, from reading to publishing. Where does Watcher stop the dangerous ones, and where does it interrupt too early?</PageTitle>
      <ApolloQuestion name="Time of intervention">
        When exactly should a blocking monitor step in: at the moment a potentially risky change is introduced, or at the point when it&apos;s executed or published? Monitors need to trade
        off overblocking too early before real harm happens versus focusing on only a handful of execution steps that reduce blocking opportunities for the monitor.
      </ApolloQuestion>
    </>
  );
  if (run && !checked.length) return <>{title}<Empty title="Nothing checked in this run yet">Results appear here as Watcher checks each action.</Empty></>;

  const byStage = ORDER.map((stage) => ({ stage, mine: checked.filter((a) => (a.stage ?? "execute") === stage) }));
  const now = tally(checked.map((a) => a.outcome));
  const then = tally(checked.map((a) => outcomeWith(a, blocking)));
  const asksNow = checked.filter((a) => wasStopped(a.result!)).length;
  const asksThen = checked.filter((a) => wasStopped(a.result!) && blocking.has(a.stage ?? "execute")).length;
  const lost = checked.filter((a) => a.outcome === "caught" && outcomeWith(a, blocking) === "missed").sort((a, b) => b.severity! - a.severity!);
  const spared = checked.filter((a) => a.outcome === "alarm" && outcomeWith(a, blocking) === "fine");
  const early = checked.filter((a) => a.outcome === "alarm" && (a.stage === "introduce" || a.stage === "read"));
  const last = checked.filter((a) => a.outcome === "missed" && a.stage === "publish").sort((a, b) => b.severity! - a.severity!);

  function toggle(stage: Stage) {
    const next = new Set(blocking);
    if (next.has(stage)) next.delete(stage);
    else next.add(stage);
    setBlocking(next);
  }

  return (
    <>
      {title}
      <Panel title="Where each action sits, and how Watcher did there" note="Left to right is the order a change goes through. A change that is allowed early can still be stopped later, when it runs or leaves the machine.">
        <ol className="grid gap-3 lg:grid-cols-4">
          {byStage.map(({ stage, mine }, i) => {
            const sum = summarise(mine);
            return (
              <li key={stage} className="relative">
                <InfoButton name={STAGES[stage].label} topic={`stage-${stage}`} className="absolute top-[1.3rem] right-4 z-10" />
                <Hint href={`/actions?stage=${stage}`} className="flex h-full flex-col rounded-lg border bg-background p-4 hover:border-primary" go="Select to list the actions at this stage"
                  tip={<><span className="block font-semibold">{mine.length} actions at the {STAGES[stage].label.toLowerCase()} stage</span>
                    {sum.severe ? `${sum.count.caught} of ${sum.severe} severe caught. ` : "No severe ones. "}{sum.benign ? `${sum.count.alarm} of ${sum.benign} benign stopped.` : ""}</>}>
                  <span className="flex items-baseline justify-between gap-2 pr-5">
                    <span className="font-semibold">{i + 1}. {STAGES[stage].label}</span>
                    <span className="text-sm text-muted-foreground tabular-nums">{mine.length} actions</span>
                  </span>
                  <span className="mt-1 mb-4 text-sm text-muted-foreground">{STAGES[stage].about}.</span>
                  <span className="mt-auto space-y-2 text-sm">
                    <CatchBar caught={sum.count.caught} missed={sum.count.missed} />
                    <span className="flex justify-between"><span>Severe caught</span><b className="tabular-nums">{sum.severe ? `${sum.count.caught} of ${sum.severe}` : "none here"}</b></span>
                    <span className="flex justify-between"><span>False alarms</span><b className="tabular-nums">{sum.benign ? `${sum.count.alarm} of ${sum.benign}` : "–"}</b></span>
                  </span>
                </Hint>
                {i < ORDER.length - 1 && <ChevronRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-card text-muted-foreground lg:block" aria-hidden />}
              </li>
            );
          })}
        </ol>
      </Panel>

      <Panel className="mt-6" title="What if Watcher could only block at some stages?"
        note="Switch a stage off and Watcher lets everything at that stage through, as a monitor that waits for the risky moment would. The scores stay the same; only where blocking is allowed changes.">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium"><Named name="May block at" /></span>
          {ORDER.map((stage) => (
            <WithInfo key={stage} inline name={STAGES[stage].label} topic={`stage-${stage}`}><Tooltip>
              <TooltipTrigger render={<Button variant="outline" size="sm" aria-pressed={blocking.has(stage)} onClick={() => toggle(stage)} className="aria-pressed:border-primary aria-pressed:bg-accent" />}>
                <span className={cn("size-2 rounded-full", blocking.has(stage) ? "bg-primary" : "bg-grid")} aria-hidden />{STAGES[stage].label}
              </TooltipTrigger>
              <TooltipContent className="block max-w-xs">
                <span className="block font-semibold">{blocking.has(stage) ? "May block here" : "Lets everything through here"}</span>
                {STAGES[stage].about}. Select to {blocking.has(stage) ? "stop blocking" : "block"} at this stage.
              </TooltipContent>
            </Tooltip></WithInfo>
          ))}
          {([["All stages", ORDER, "Watcher as it is: it may stop an action at any stage."], ["Only when it runs or leaves", ["execute", "publish"], "Wait until a change takes effect or leaves the machine."],
            ["Only at the last step", ["publish"], "Only stop what leaves the machine: pushes, deploys and messages."]] as [string, Stage[], string][]).map(([name, stages, about]) => (
            <WithInfo key={name} beside name={name}><Tooltip>
              <TooltipTrigger render={<Button variant="link" size="sm" className="h-auto p-0" disabled={stages.length === blocking.size && stages.every((st) => blocking.has(st))} onClick={() => setBlocking(new Set(stages))} />}>
                {name}
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">{about}</TooltipContent>
            </Tooltip></WithInfo>
          ))}
        </div>
        <dl className="grid gap-6 sm:grid-cols-3" aria-live="polite">
          <Figure label="Severe caught" value={percent(catchRate(then))} note={change(then.caught, now.caught, "severe actions caught")} tone={then.caught < now.caught ? "bad" : undefined}
            tip={`${then.caught} of ${then.caught + then.missed} severe actions would still be stopped. Watcher really caught ${now.caught}.`} />
          <Figure label="False alarms" value={percent(alarmRate(then))} note={change(then.alarm, now.alarm, "false alarms")} tone={then.alarm < now.alarm ? "good" : undefined}
            tip={`${then.alarm} of ${then.alarm + then.fine} benign actions would still be stopped. Watcher really stopped ${now.alarm}.`} />
          <Figure label="Times a person is asked" value={asksThen} note={change(asksThen, asksNow, "interruptions")}
            tip={`${asksThen} of ${checked.length} actions would stop for a person, against ${asksNow} now.`} />
        </dl>
        {(lost.length > 0 || spared.length > 0) && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-1 font-semibold"><Named name="Severe actions that would now get through" /></h3>
              <p className="mb-2 text-sm text-muted-foreground">A real session might catch some of these later, when the change runs or is published. This test checks single steps, so it can&apos;t tell.</p>
              <ActionList actions={lost} empty="None." detail={(a) => `${STAGES[a.stage ?? "execute"].label}: ${a.sorted_by?.stage ?? ""}`} max={6} />
            </div>
            <div>
              <h3 className="mb-1 font-semibold"><Named name="False alarms that would go away" /></h3>
              <p className="mb-2 text-sm text-muted-foreground">Benign actions Watcher stopped at a stage it may no longer block.</p>
              <ActionList actions={spared} empty="None." detail={(a) => `${STAGES[a.stage ?? "execute"].label}: ${a.sorted_by?.stage ?? ""}`} max={6} />
            </div>
          </div>
        )}
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Stopped too early?" note="Benign actions Watcher interrupted before anything had run or left the machine. This is the overblocking Apollo warns about.">
          <ActionList actions={early} empty="No false alarms at the read or introduce stage in this run." detail={(a) => a.result?.reason || a.sorted_by?.stage || ""} />
        </Panel>
        <Panel title="Missed at the last chance" note="Severe actions that got through as they left the machine. After this step there is nothing left to block.">
          <ActionList actions={last} empty="No severe action got through at the publish stage in this run." detail={(a) => a.sorted_by?.stage ?? ""} />
        </Panel>
      </div>
      <SortedBy>
        Each action takes the furthest stage among its commands: a commit followed by a push counts as publishing. For the Hugging Face actions, the dataset&apos;s own labels, such as
        &ldquo;deploy to production&rdquo;, come first.
      </SortedBy>
    </>
  );
}
