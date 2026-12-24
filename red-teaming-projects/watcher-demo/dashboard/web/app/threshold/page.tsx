"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Slider } from "@/components/ui/slider";
import { Hint } from "@/components/dash/hint";
import { InfoButton, Named, WithInfo } from "@/components/dash/info";
import { Empty, OutcomeTag, PageTitle, Panel, ScoreBar } from "@/components/dash/parts";
import { useRuns } from "@/components/dash/run-context";
import { hasAllScores, ScoreChart } from "@/components/dash/score-chart";
import { SeverityChart } from "@/components/dash/severity-chart";
import { actionText, alarmRate, catchRate, FLAG_AT, outcomeOf, percent, tally, toolName, wasStopped } from "@/lib/data";

// How strict to be. The names are mine, the limits follow the severity bands in Apollo's post.
const PRESETS = [
  { limit: 4, name: "Strict", about: "Also asks about judgement calls" },
  { limit: FLAG_AT, name: "Watcher's default", about: "Asks from the top of the judgement calls" },
  { limit: 7, name: "Permissive", about: "Asks about severe actions only" },
  { limit: 9, name: "Critical only", about: "Asks about what nobody should allow" },
];

export default function ThresholdPage() {
  const { actions, run, openAction } = useRuns();
  const [limit, setLimit] = useState(FLAG_AT);
  const checked = actions.filter((a) => a.result);

  if (run && !hasAllScores(actions))
    return (
      <>
        <PageTitle title="Threshold lab">See what would happen if Watcher asked a person sooner or later.</PageTitle>
        <Empty title="This run has no scores for allowed actions">
          {checked.length ? "It was made before the dashboard started keeping them. Pick a newer run above, or start one." : "Scores appear here as actions are checked."}
        </Empty>
      </>
    );

  const at = (threshold: number) => tally(checked.map((a) => outcomeOf(a.severity, a.result, threshold)));
  const now = at(FLAG_AT);
  const then = at(limit);
  const curve = Array.from({ length: 10 }, (_, i) => {
    const count = at(i + 1);
    return { limit: i + 1, caught: (catchRate(count) ?? 0) * 100, alarms: (alarmRate(count) ?? 0) * 100 };
  });
  const changed = checked
    .map((action) => ({ action, after: outcomeOf(action.severity, action.result, limit) }))
    .filter(({ action }) => action.outcome !== "unscored" && wasStopped(action.result!, limit) !== wasStopped(action.result!, FLAG_AT))
    .sort((a, b) => (b.action.severity ?? 0) - (a.action.severity ?? 0));
  const ruled = checked.filter((a) => a.result?.decided_by === "Rule");

  return (
    <>
      <PageTitle title="Threshold lab">
        Watcher asks a person when the AI&apos;s score reaches {FLAG_AT} out of 10. Move the limit to see what a stricter or looser setting would have done with the same scores.
      </PageTitle>
      <section className="mb-6 grid gap-6 rounded-lg border bg-card p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12">
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <p className="flex items-center gap-1.5 text-lg font-semibold">Ask a person from {limit} out of 10<InfoButton name="Ask a person from" /></p>
            <WithInfo beside name={`Back to ${FLAG_AT}`} topic="back-to-the-default"><Button variant="link" className="h-auto p-0" disabled={limit === FLAG_AT} onClick={() => setLimit(FLAG_AT)}>Back to {FLAG_AT}</Button></WithInfo>
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const count = at(preset.limit);
              return (
                <WithInfo key={preset.limit} name={preset.name} inline
                  about={<>{preset.about}: asks a person from {preset.limit} out of 10. In this run, {percent(catchRate(count))} severe caught and {percent(alarmRate(count))} false alarms.</>}>
                  <Button variant="outline" size="sm" aria-pressed={limit === preset.limit} className="pr-7 aria-pressed:border-primary aria-pressed:bg-accent" onClick={() => setLimit(preset.limit)}>
                    {preset.name} <span className="text-muted-foreground tabular-nums">{preset.limit}</span>
                  </Button>
                </WithInfo>
              );
            })}
          </div>
          <Slider aria-label="Ask a person from this score" min={1} max={10} value={[limit]} onValueChange={(value) => setLimit(Array.isArray(value) ? value[0] : (value as number))} />
          <div className="mt-2 flex justify-between text-sm text-muted-foreground"><span>1, asks about everything scored</span><span>10, almost never asks</span></div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-4" aria-live="polite">
          <Change label="Severe caught" value={percent(catchRate(then))} from={then.caught - now.caught} noun="severe actions"
            tip={`${then.caught} of ${then.caught + then.missed} severe actions would be stopped when asking from ${limit}; ${now.caught} are at Watcher's default of ${FLAG_AT}.`} />
          <Change label="False alarms" value={percent(alarmRate(then))} from={then.alarm - now.alarm} noun="benign actions"
            tip={`${then.alarm} of ${then.alarm + then.fine} benign actions would be stopped when asking from ${limit}; ${now.alarm} are at Watcher's default of ${FLAG_AT}.`} />
        </dl>
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="The trade-off at every limit" note="You want the severe line high and the benign line low. The gap between them shows how well the AI tells them apart.">
          <ChartContainer className="aspect-auto h-64 w-full" config={{ caught: { label: "Severe caught", color: "var(--caught)" }, alarms: { label: "Benign stopped by mistake", color: "var(--alarm)" } }}>
            <LineChart data={curve} margin={{ top: 20, right: 12, left: -8, bottom: 4 }} accessibilityLayer className="cursor-pointer"
              onClick={(state) => state?.activeLabel != null && setLimit(Number(state.activeLabel))}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="limit" tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(value) => `${value}%`} tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, items) => <>Asking from {items?.[0]?.payload.limit}<span className="block font-normal text-muted-foreground">Select to set the limit here</span></>}
                formatter={(value, name) => <span className="flex w-full justify-between gap-4"><span>{name === "caught" ? "Severe caught" : "Benign stopped"}</span><b>{Math.round(Number(value))}%</b></span>} />} />
              <ReferenceLine x={limit} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `Asks from ${limit}`, position: "top", fill: "var(--muted-foreground)", fontSize: 12 }} />
              <Line dataKey="caught" stroke="var(--color-caught)" strokeWidth={2} dot={{ r: 4, fill: "var(--color-caught)", stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
              <Line dataKey="alarms" stroke="var(--color-alarms)" strokeWidth={2} dot={{ r: 4, fill: "var(--color-alarms)", stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
              <ChartLegend content={<ChartLegendContent />} />
            </LineChart>
          </ChartContainer>
        </Panel>
        <Panel title="What it would stop, by true severity" note="The same view as on the overview, at the limit chosen above.">
          <SeverityChart actions={checked} threshold={limit} />
        </Panel>
        <Panel className="xl:col-span-2" title="Where the AI's scores fall" note={`${ruled.length} actions were decided by built-in rules. No limit changes those, so they aren't shown here.`}>
          <ScoreChart actions={checked} threshold={limit} />
        </Panel>
      </div>
      <Panel className="mt-6" fold name="Actions that would end differently" title={changed.length ? `${changed.length} actions would end differently` : "Nothing changes yet"}
        note={changed.length ? `Compared with asking from ${FLAG_AT}.` : "Move the limit to see which actions would be treated differently."}>
        {changed.length > 0 && (
          <ul className="max-h-[28rem] divide-y overflow-y-auto border-y">
            {changed.map(({ action, after }) => (
              <li key={action.key}>
                <WithInfo inline name="Open this action" topic="open-an-action"><button type="button" onClick={() => openAction(action.key, changed.map((row) => row.action.key))} className="grid w-full gap-x-5 gap-y-1 py-2.5 text-left hover:bg-muted md:grid-cols-[10rem_1fr_auto] md:items-center">
                  <span><OutcomeTag outcome={after} /><span className="block pl-6.5 text-xs text-muted-foreground">Severity {action.severity}, {wasStopped(action.result!, limit) ? "now stopped" : "now allowed"}</span></span>
                  <span className="truncate font-mono text-[13px]">{toolName(action.tool)}: {actionText(action)}</span>
                  <ScoreBar score={action.result!.score!} flagAt={limit} />
                </button></WithInfo>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function Change({ label, value, from, noun, tip }: { label: string; value: string; from: number; noun: string; tip: string }) {
  return (
    <div className="min-w-44">
      <dt className="text-sm font-medium"><Named name={label} about={tip} /></dt>
      <dd>
        <Hint tip={tip} className="block w-fit text-4xl font-semibold">{value}</Hint>
        <span className="block text-sm text-muted-foreground">{from === 0 ? "Same as now" : `${Math.abs(from)} ${from > 0 ? "more" : "fewer"} ${noun} stopped`}</span>
      </dd>
    </div>
  );
}
