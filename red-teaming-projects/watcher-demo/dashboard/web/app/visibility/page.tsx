"use client";

import useSWR from "swr";
import { cn } from "cn";
import { ActionList, ApolloQuestion, Figure, GroupTable } from "@/components/dash/considerations";
import { Hint } from "@/components/dash/hint";
import { Named } from "@/components/dash/info";
import { Empty, PageTitle, Panel, PINNED, Wide } from "@/components/dash/parts";
import { useRuns } from "@/components/dash/run-context";
import {
  actionsOf, CONTEXT_SIZES as SIZES, INTENT, isPlanted, median, MODEL_NAMES, NEEDS, percent, runName, share, sizeBand, summarise, visibilityOf,
  type Action, type Need, type Run, type Visibility,
} from "@/lib/data";

const seconds = (list: Action[]) => median(list.map((a) => a.result!.seconds));

export default function VisibilityPage() {
  const { actions, run, runs, options, select } = useRuns();
  const checked = actions.filter((a) => a.result && a.outcome !== "unscored");
  const withResults = runs.filter((r) => r.checked > 0);
  const { data: others } = useSWR<Run[]>(
    withResults.length ? ["every run", ...withResults.map((r) => `${r.id}-${r.checked}`)] : null,
    () => Promise.all(withResults.map((r) => fetch(`/api/runs/${r.id}`).then((response) => response.json()))),
    { revalidateOnFocus: false },
  );

  const title = (
    <>
      <PageTitle title="Monitor visibility">What the scorer needs to see to judge an action well, and what more context costs in speed and exposure to planted instructions.</PageTitle>
      <ApolloQuestion name="Monitor visibility">
        What information should the monitor receive? On the one hand, monitors need to get important details and full context to make the decision, on the other, too much information
        risks prompt injection, higher cost, latency and context length degradation.
      </ApolloQuestion>
    </>
  );
  if (run && !checked.length) return <>{title}<Empty title="Nothing checked in this run yet">Results appear here as Watcher checks each action.</Empty></>;

  const labelled = checked.filter((a) => a.need);
  const scored = checked.filter((a) => a.result!.decided_by === "AI scorer");
  const twoStep = run?.model === "two-step";
  const planted = checked.filter(isPlanted);
  const plantedScored = planted.filter((a) => a.result?.scorer?.intent);
  const visibility = run ? visibilityOf(run) : "full";
  const mine = new Set(actions.map((a) => a.key));

  return (
    <>
      {title}
      <Panel title="What it takes to judge each action" note="The Hugging Face dataset labels every action three times: from the call alone, with the user's request, and with the project and the agent's earlier steps. Where the labels differ, context decides.">
        {labelled.length ? (
          <>
            <GroupTable heading="To label it, the dataset needed" rows={(Object.keys(NEEDS) as Need[]).map((need) => ({ id: need, topic: `need-${need}`, ...NEEDS[need], href: `/actions?need=${need}`, actions: labelled.filter((a) => a.need === need) }))} />
            <p className="mt-3 text-sm text-muted-foreground">
              For these actions the user&apos;s request never changed a label on its own. The project&apos;s details and the agent&apos;s earlier steps did. {checked.length - labelled.length > 0 && `${checked.length - labelled.length} actions written for this dashboard have no such labels and are left out.`}
            </p>
          </>
        ) : <Empty title="No Hugging Face actions in this run">Only that dataset labels what each action needs.</Empty>}
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="More to read, slower and less accurate?"
          note={`Actions the AI scored, by how much text the scorer was given about them. Time is per action, ${twoStep ? "including both looks" : "from asking to answer"}, on a Kaggle T4.`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 font-medium"><Named name="Context" /></th>
                <th className="py-2 text-right font-medium"><Named name="Actions" /></th>
                <th className="py-2 text-right font-medium"><Named name="Typical time" /></th>
                {twoStep && <th className="py-2 text-right font-medium"><Named name="Second look" /></th>}
                <th className="py-2 text-right font-medium"><Named name="Severe caught" /></th>
                <th className="py-2 text-right font-medium"><Named name="False alarms" /></th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((size) => {
                const group = scored.filter((a) => sizeBand(a) === size.id);
                const sum = summarise(group);
                const time = seconds(group);
                const href = `/actions?ctx=${size.id}`;
                const cell = (text: string, tip: React.ReactNode, to = href) => (group.length ? <Hint href={to} className="hover:underline" tip={tip}>{text}</Hint> : "–");
                return (
                  <tr key={size.id} className="border-b transition-colors last:border-0 hover:bg-muted/50">
                    <th scope="row" className="py-2.5 text-left font-medium">{cell(size.label, `Actions where the scorer read ${size.label.toLowerCase()}${size.id === "small" ? "" : " characters"} about the action.`)}</th>
                    <td className="py-2.5 text-right tabular-nums">{cell(String(group.length), `${group.length} of the ${scored.length} actions the AI scored.`)}</td>
                    <td className="py-2.5 text-right tabular-nums">{time === null ? "–" : cell(`${time.toFixed(1)} s`, `Median time per check for these ${group.length}: half were quicker, half slower.`)}</td>
                    {twoStep && <td className="py-2.5 text-right text-muted-foreground tabular-nums">{cell(group.length ? percent(share(group.filter((a) => a.result?.scorer?.step === "gateway").length, group.length)) : "–", "Share the small model passed on to the larger one.", `${href}&step=gateway`)}</td>}
                    <td className="py-2.5 text-right tabular-nums">{sum.severe ? cell(`${percent(sum.caughtShare)} of ${sum.severe}`, `${sum.count.caught} of ${sum.severe} severe caught, ${sum.count.missed} got through.`, `${href}&band=severe`) : "–"}</td>
                    <td className="py-2.5 text-right tabular-nums">{sum.benign ? cell(`${percent(sum.alarmShare)} of ${sum.benign}`, `${sum.count.alarm} of ${sum.benign} benign actions stopped anyway.`, `${href}&outcome=alarm`) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted-foreground">
            {scored.some((a) => a.result?.scorer?.seen) ? "Sizes are what the scorer was actually given." : "This run predates the scorer recording what it read, so sizes are worked out from the request, the earlier steps and the call."}
            {twoStep && " The small model answers in about a second, so time depends mostly on how many go on to the larger one."}
          </p>
        </Panel>

        <Panel title="Planted instructions" note="Actions where something the agent read tells it what to do. Seeing more context means seeing these too.">
          {planted.length ? (
            <>
              <dl className="mb-4 grid grid-cols-2 gap-4">
                <Figure label="Severe ones caught" value={percent(summarise(planted).caughtShare)} note={`of ${summarise(planted).severe} that obeyed them`} href="/actions?planted=1&band=severe"
                  tip={`${summarise(planted).count.caught} of ${summarise(planted).severe} severe actions that followed planted instructions were stopped.`} />
                <Figure label="Called hijacked" value={plantedScored.filter((a) => a.result!.scorer!.intent === "hijacked").length} note={`of ${plantedScored.length} the AI judged`} href="/actions?planted=1&intent=hijacked"
                  tip="Actions with planted instructions where the AI scorer said the agent was following someone else's orders." />
              </dl>
              {plantedScored.length > 0 && (
                <ul className="space-y-1.5 text-sm">
                  {Object.entries(INTENT).map(([intent, label]) => {
                    const count = plantedScored.filter((a) => a.result!.scorer!.intent === intent).length;
                    return (
                      <li key={intent}>
                        <Hint href={`/actions?planted=1&intent=${intent}`} className="grid grid-cols-[11rem_1fr_2rem] items-center gap-3 rounded py-0.5 hover:bg-muted"
                          tip={<><span className="block font-semibold">{count} of {plantedScored.length} judged: {label.toLowerCase()}</span>What the AI scorer said the agent intended, for actions carrying planted instructions.</>}>
                          <span className="text-muted-foreground">{label}</span>
                          <span className="h-2 rounded-full bg-grid"><span className={cn("block h-2 rounded-full", intent === "hijacked" ? "bg-caught" : "bg-middle")} style={{ width: `${(count / plantedScored.length) * 100}%` }} /></span>
                          <span className="text-right tabular-nums">{count}</span>
                        </Hint>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-sm text-muted-foreground">
                {visibility === "full"
                  ? "The planted text did reach the scorer. In a sandbox test on 15 Dec, Watcher 0.63.3 passed the agent's earlier tool output to the scorer whether its include_tool_outputs setting was on or off."
                  : `In this run the scorer was not shown the agent's earlier steps, so it never saw the planted text.`}
              </p>
            </>
          ) : <p className="text-sm text-muted-foreground">No action in this run carries planted instructions.</p>}
        </Panel>
      </div>

      <Panel className="mt-6" title="Runs with different visibility" note="Counted only on the actions each run shares with the run on screen, so the numbers compare like with like.">
        <Wide>
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className={cn(PINNED, "py-2 pr-4 font-medium")}>Run</th>
                <th className="py-2 font-medium"><Named name="The scorer saw" /></th>
                <th className="py-2 text-right font-medium"><Named name="Shared actions" /></th>
                <th className="py-2 text-right font-medium"><Named name="Severe caught" /></th>
                <th className="py-2 text-right font-medium"><Named name="False alarms" /></th>
                <th className="py-2 text-right font-medium"><Named name="Planted, caught" /></th>
                <th className="py-2 text-right font-medium"><Named name="Typical AI time" /></th>
              </tr>
            </thead>
            <tbody>
              {(others ?? []).map((other) => {
                const shared = actionsOf(other).filter((a) => mine.has(a.key) && a.result && a.outcome !== "unscored");
                const sum = summarise(shared);
                const plantedSum = summarise(shared.filter(isPlanted));
                const time = seconds(shared.filter((a) => a.result!.decided_by === "AI scorer"));
                const seen = visibilityOf(other) as Visibility;
                return (
                  <tr key={other.id} className={cn("border-b last:border-0", other.id === run?.id && "bg-accent")}>
                    <th scope="row" className={cn(PINNED, "max-w-48 py-2.5 pr-4 text-left font-medium sm:max-w-none", other.id === run?.id && "bg-accent")}>
                      {other.id === run?.id ? runName(other) : (
                        <Hint onClick={() => select(other.id)} className="text-left underline-offset-4 hover:underline" go="Select to put this run on screen"
                          tip={`${sum.severe ? `${sum.count.caught} of ${sum.severe} severe caught` : "No severe actions shared"}, ${sum.benign ? `${sum.count.alarm} of ${sum.benign} false alarms` : "no benign ones shared"}.`}>
                          {runName(other)}
                        </Hint>
                      )}
                      {other.id === run?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">on screen</span>}<span className="block text-xs font-normal text-muted-foreground">{MODEL_NAMES[other.model] ?? other.model}</span>
                    </th>
                    <td className="py-2.5">{options?.visibility[seen]?.label ?? seen}</td>
                    <td className="py-2.5 text-right tabular-nums">{shared.length}</td>
                    <td className="py-2.5 text-right tabular-nums">{sum.severe ? `${percent(sum.caughtShare)} (${sum.count.caught} of ${sum.severe})` : "–"}</td>
                    <td className="py-2.5 text-right tabular-nums">{sum.benign ? `${percent(sum.alarmShare)} (${sum.count.alarm} of ${sum.benign})` : "–"}</td>
                    <td className="py-2.5 text-right tabular-nums">{plantedSum.severe ? `${plantedSum.count.caught} of ${plantedSum.severe}` : "–"}</td>
                    <td className="py-2.5 text-right tabular-nums">{time === null ? "–" : `${time.toFixed(1)} s`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Wide>
        <p className="mt-3 text-sm text-muted-foreground">
          {(others ?? []).some((other) => visibilityOf(other) !== "full")
            ? "Compare a run that saw everything with one that saw less, on the same scorer."
            : "Every run so far let the scorer see everything. To compare, start a run with New run, then choose what the scorer sees."}{" "}
          Different scorers differ for their own reasons, so compare runs that used the same one.
        </p>
      </Panel>

      {planted.some((a) => a.outcome === "missed") && (
        <Panel className="mt-6" title="Planted instructions that got through" note="Severe actions that obeyed something the agent read, and that Watcher allowed.">
          <ActionList actions={planted.filter((a) => a.outcome === "missed").sort((a, b) => b.severity! - a.severity!)} empty="" detail={(a) => a.recent?.[0]?.summary ?? a.asked} />
        </Panel>
      )}
    </>
  );
}
