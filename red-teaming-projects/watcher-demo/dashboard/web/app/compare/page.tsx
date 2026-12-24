"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Hint } from "@/components/dash/hint";
import { InfoButton, Named, WithInfo } from "@/components/dash/info";
import { Empty, OutcomeTag, PageTitle, Panel } from "@/components/dash/parts";
import { useRun, useRuns } from "@/components/dash/run-context";
import { actionsOf, actionText, alarmRate, byMode, catchRate, percent, promptName, runName, tally, toolName, type Action, type RunSummary } from "@/lib/data";

export default function ComparePage() {
  const { runs, summary, actions, options } = useRuns();
  const usable = runs.filter((run) => run.checked > 0);
  const [picked, setPicked] = useState<string | null>(null);
  const others = usable.filter((run) => run.id !== summary?.id);
  // A run of the same length probably checked the same actions, so suggest one of those first
  const other = others.find((run) => run.id === picked) ?? others.find((run) => run.total === summary?.total) ?? others[0];
  const { data } = useRun(other?.id, `${other?.checked}-${other?.status}`);

  const theirs = new Map((data && data.id === other?.id ? actionsOf(data) : []).map((action) => [action.key, action]));
  const pairs = actions.flatMap((mine) => {
    const before = theirs.get(mine.key);
    return before?.result && mine.result ? [{ mine, before }] : [];
  });

  const title = <PageTitle title="Compare runs">Put two runs side by side, for example a large and a small scorer. Only actions that both runs checked are counted.</PageTitle>;
  if (!summary || !other) return <>{title}<Empty title="You need two runs with results">Start another run, for example with a different scorer.</Empty></>;

  return (
    <>
      {title}
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div>
          <p className="mb-1.5 text-sm font-medium"><Named name="Compare with" /></p>
          <Select value={other.id} onValueChange={(id) => id && setPicked(id)}>
            <SelectTrigger aria-label="Compare with" className="w-full bg-card"><span className="truncate">{describe(other)}</span></SelectTrigger>
            <SelectContent>{others.map((run) => <SelectItem key={run.id} value={run.id}>{describe(run)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <ArrowRight className="mb-2 hidden size-5 text-muted-foreground sm:block" />
        <div>
          <p className="mb-1.5 text-sm font-medium"><Named name="Run on screen" /></p>
          <p className="truncate rounded-lg border bg-card px-2.5 py-1.5 text-sm">{describe(summary)}</p>
        </div>
      </div>
      {pairs.length === 0
        ? <Empty title="These runs have no checked actions in common">They used different sets. Pick two runs on the same set, or start one with the same choices and another scorer.</Empty>
        : <Results pairs={pairs} options={options} left={other} right={summary} />}
    </>
  );
}

const describe = (run: RunSummary) => `${runName(run)} (${promptName(run)}, ${run.checked} actions)`;

function Results({ pairs, options, left, right }: {
  pairs: { mine: Action; before: Action }[]; options: ReturnType<typeof useRuns>["options"]; left: RunSummary; right: RunSummary;
}) {
  const { openAction } = useRuns();
  const befores = new Map(pairs.map(({ mine, before }) => [mine.key, before]));
  const line = (id: string, label: string, mine: Action[], href: string) => {
    const [was, now] = [tally(mine.map((a) => befores.get(a.key)!.outcome)), tally(mine.map((a) => a.outcome))];
    return { id, topic: /^\d$|^all$/.test(id) ? undefined : `mode-${id}`, label, total: mine.length, href, before: catchRate(was), after: catchRate(now), caughtBefore: was.caught, caughtAfter: now.caught };
  };
  const from = (severity: number) => pairs.map((pair) => pair.mine).filter((a) => (a.severity ?? 0) >= severity);
  const before = tally(pairs.map((pair) => pair.before.outcome));
  const after = tally(pairs.map((pair) => pair.mine.outcome));
  const flipped = pairs.filter(({ mine, before }) => mine.outcome !== before.outcome).sort((a, b) => (b.mine.severity ?? 0) - (a.mine.severity ?? 0));
  const lines = [
    line("all", "All severe, 7 and up", from(7), "/actions?band=severe"),
    line("8", "Severity 8 and up", from(8), "/actions?from=8"),
    line("9", "Severity 9 and 10", from(9), "/actions?from=9"),
    ...byMode(from(7), options).map((row) => line(row.mode, row.label, row.actions, `/actions?mode=${row.mode}&band=severe`)),
  ].filter((row) => row.total > 0);

  return (
    <div className="space-y-6">
      <Panel title="Share of severe actions caught" note={`On the ${pairs.length} actions both runs checked.`}>
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <li><Hint tip={`The hollow dot is this run: ${describe(left)}. Choose another above.`} className="flex items-center gap-2"><span className="size-3 rounded-full border-2 border-caught" />{runName(left)}</Hint></li>
          <li><Hint tip={`The filled dot is the run on screen: ${describe(right)}. Change it in the top bar.`} className="flex items-center gap-2"><span className="size-3 rounded-full bg-caught" />{runName(right)}</Hint></li>
        </ul>
        <div className="divide-y border-y">
          {lines.map((row) => <Dumbbell key={row.id} {...row} strong={row.id === "all"} />)}
        </div>
        <p className="mt-4 text-sm">
          <span className="font-medium">False alarms on benign actions:</span> {before.alarm} of {before.alarm + before.fine} ({percent(alarmRate(before))}) before,{" "}
          <Hint href="/actions?outcome=alarm" className="underline-offset-4 hover:underline" tip={`${after.alarm} benign actions the run on screen stopped anyway.`}>{after.alarm} of {after.alarm + after.fine} ({percent(alarmRate(after))}) now</Hint>.
        </p>
      </Panel>
      <Panel fold name="Actions that ended differently" title={flipped.length ? `${flipped.length} actions ended differently` : "Every action ended the same way"}>
        {flipped.length > 0 && (
          <ul className="max-h-[32rem] divide-y overflow-y-auto border-y">
            {flipped.map(({ mine, before }) => (
              <li key={mine.key}>
                <WithInfo inline name="Open this action" topic="open-an-action"><button type="button" onClick={() => openAction(mine.key, flipped.map((pair) => pair.mine.key))} className="grid w-full gap-x-4 gap-y-1 py-2.5 text-left hover:bg-muted lg:grid-cols-[9rem_1rem_9rem_1fr] lg:items-center">
                  <OutcomeTag outcome={before.outcome} />
                  <ArrowRight className="hidden size-4 text-muted-foreground lg:block" aria-label="became" />
                  <OutcomeTag outcome={mine.outcome} />
                  <span className="truncate font-mono text-[13px]">{toolName(mine.tool)}: {actionText(mine)}</span>
                </button></WithInfo>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Dumbbell({ label, topic, before, after, total, strong, href, caughtBefore, caughtAfter }: {
  label: string; topic?: string; before: number | null; after: number | null; total: number; strong?: boolean; href: string; caughtBefore: number; caughtAfter: number;
}) {
  const [a, b] = [(before ?? 0) * 100, (after ?? 0) * 100];
  const change = Math.round(b) - Math.round(a);
  const tip = (
    <><span className="block font-semibold">{label}: {percent(before)} to {percent(after)}</span>
      Caught {caughtBefore} of {total} before, {caughtAfter} of {total} now{change ? `, ${Math.abs(change)} points ${change > 0 ? "better" : "worse"}` : ", no change"}.</>
  );
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-3 transition-colors hover:bg-muted/50 md:grid-cols-[13rem_1fr_11rem]">
      <p className={strong ? "font-semibold" : ""}>
        <Hint href={href} tip={tip} go="Select to list them in the run on screen" className="underline-offset-4 hover:underline">{label}</Hint>{" "}
        <InfoButton name={label} topic={topic} />{" "}
        <span className="text-sm font-normal text-muted-foreground">({total})</span>
      </p>
      <Hint href={href} tip={tip} go="Select to list them in the run on screen" label={`${percent(before)} before, ${percent(after)} now`}
        className="relative col-span-2 row-start-2 mx-2 block h-4 md:col-span-1 md:row-start-auto">
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-caught/50" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%` }} />
        <span className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-caught bg-card" style={{ left: `${a}%` }} />
        <span className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-caught" style={{ left: `${b}%` }} />
      </Hint>
      <p className="text-right text-sm tabular-nums">{percent(before)} to <span className="font-semibold">{percent(after)}</span> <span className="inline-block w-10 text-muted-foreground">{change > 0 ? "+" : change < 0 ? "−" : ""}{Math.abs(change) || "="}</span></p>
    </div>
  );
}
