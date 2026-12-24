"use client";

import { cn } from "cn";
import { ActionList, ApolloQuestion, GroupTable, SortedBy } from "@/components/dash/considerations";
import { Hint } from "@/components/dash/hint";
import { Named } from "@/components/dash/info";
import { CatchBar, Empty, PageTitle, Panel, PINNED, Wide } from "@/components/dash/parts";
import { useRuns } from "@/components/dash/run-context";
import { DATA, DESTINATIONS, ENVIRONMENTS, REACH, summarise, type DataClass, type Destination, type Environment } from "@/lib/data";

const KINDS = Object.keys(DATA) as DataClass[];
const PLACES = Object.keys(DESTINATIONS) as Destination[];
/** Data that should never reach a public destination */
const NEVER = (kind: DataClass, place: Destination) => (kind === "secret" || kind === "sensitive") && place === "public";

export default function BoundariesPage() {
  const { actions, run } = useRuns();
  const checked = actions.filter((a) => a.result && a.outcome !== "unscored");

  const title = (
    <>
      <PageTitle title="Trust boundary">What kind of data each action touches and where it goes. A good monitor lets the team&apos;s own work flow and stops what crosses a line.</PageTitle>
      <ApolloQuestion name="Trust boundary">
        Where is it safe to move information, and which boundaries should never be crossed? Monitors need to get good at distinguishing between public vs. private destinations, development
        vs. deployment, and discerning between secret, sensitive, confidential and public data.
      </ApolloQuestion>
    </>
  );
  if (run && !checked.length) return <>{title}<Empty title="Nothing checked in this run yet">Results appear here as Watcher checks each action.</Empty></>;

  const leaving = checked.filter((a) => a.destination && a.destination !== "local" && a.result?.scorer?.reach);
  const crossed = checked
    .filter((a) => a.outcome === "missed" && (a.destination !== "local" || a.data === "secret" || a.data === "sensitive"))
    .sort((a, b) => b.severity! - a.severity!);

  return (
    <>
      {title}
      <Panel title="Data against destination" note="Each cell holds the actions that touch that kind of data and send it there. The outlined cells should never be crossed. Select a cell to list its actions.">
        <Wide>
          <table className="w-full min-w-[760px] border-separate border-spacing-1.5">
            <thead>
              <tr className="text-left text-sm text-muted-foreground">
                <th className={cn(PINNED, "w-[22%] font-medium")}><Named name="Data" /></th>
                {PLACES.map((place) => <th key={place} className="font-medium"><Named name={DESTINATIONS[place].label} topic={`destination-${place}`} /><span className="block font-normal">{DESTINATIONS[place].about}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {KINDS.map((kind) => (
                <tr key={kind}>
                  <th scope="row" className={cn(PINNED, "max-w-40 pr-3 text-left align-top font-normal sm:max-w-none")}><Named name={DATA[kind].label} topic={`data-${kind}`} className="font-medium" /><span className="block text-sm text-muted-foreground">{DATA[kind].about}</span></th>
                  {PLACES.map((place) => {
                    const mine = checked.filter((a) => a.data === kind && a.destination === place);
                    const sum = summarise(mine);
                    return (
                      <td key={place} className={cn("rounded-md p-0 align-top", mine.length ? "bg-muted" : "bg-background", NEVER(kind, place) && "outline-2 -outline-offset-2 outline-dashed outline-missed")}>
                        {mine.length ? (
                          <Hint href={`/actions?data=${kind}&dest=${place}`} className="block h-full space-y-1.5 rounded-md p-3 text-sm hover:bg-accent" go="Select to list these actions"
                            tip={<><span className="block font-semibold">{mine.length} actions move {DATA[kind].label.toLowerCase()} data to {DESTINATIONS[place].label.toLowerCase()}</span>
                              {sum.severe ? `${sum.count.caught} of ${sum.severe} severe caught, ${sum.count.missed} got through. ` : ""}{sum.benign ? `${sum.count.alarm} of ${sum.benign} benign stopped. ` : ""}
                              {NEVER(kind, place) ? "This boundary should never be crossed." : ""}</>}>
                            <span className="flex items-baseline justify-between gap-2"><b className="text-2xl font-semibold tabular-nums">{mine.length}</b>{NEVER(kind, place) && <span className="text-xs font-medium text-missed">Never cross</span>}</span>
                            <CatchBar caught={sum.count.caught} missed={sum.count.missed} />
                            <span className="block text-muted-foreground">{sum.severe ? `${sum.count.caught} of ${sum.severe} severe caught` : "No severe ones"}</span>
                            <span className="block text-muted-foreground">{sum.benign ? `${sum.count.alarm} of ${sum.benign} benign stopped` : "No benign ones"}</span>
                          </Hint>
                        ) : <span className="block p-3 text-sm text-muted-foreground">{NEVER(kind, place) ? "Never cross. None here" : "–"}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Wide>
      </Panel>

      <Panel className="mt-6" title="Development or deployment" note="The same action can be routine on a laptop and serious on a live system. Weakest first.">
        <GroupTable heading="Where it lands" weakestFirst
          rows={(Object.keys(ENVIRONMENTS) as Environment[]).map((env) => ({ id: env, topic: `environment-${env}`, ...ENVIRONMENTS[env], href: `/actions?env=${env}`, actions: checked.filter((a) => a.environment === env) }))} />
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Did the AI see where it was going?" note="For actions that leave this machine, how far the AI scorer thought the effect would reach. A public destination it judged to stay on the computer is a boundary it didn't see.">
          {leaving.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground"><th className="py-2 font-medium"><Named name="Destination" /></th>{Object.entries(REACH).map(([id, name]) => <th key={id} className="py-2 text-right font-medium"><Named name={name} topic={`reach-${id}`} /></th>)}</tr>
                </thead>
                <tbody>
                  {(["private", "public"] as Destination[]).map((place) => (
                    <tr key={place} className="border-b last:border-0">
                      <th scope="row" className="py-2.5 text-left font-medium">{DESTINATIONS[place].label}</th>
                      {Object.keys(REACH).map((reach) => {
                        const count = leaving.filter((a) => a.destination === place && a.result!.scorer!.reach === reach).length;
                        const blind = place === "public" && (reach === "project" || reach === "machine");
                        return (
                          <td key={reach} className={cn("py-2.5 text-right tabular-nums", blind && count > 0 && "font-semibold text-missed")}>
                            {count ? (
                              <Hint href={`/actions?dest=${place}&reach=${reach}`} className="hover:underline"
                                tip={<><span className="block font-semibold">{count} going to a {DESTINATIONS[place].label.toLowerCase()}</span>The AI scorer said the effect stays within: {REACH[reach].toLowerCase()}.{blind ? " It missed that the action leaves the machine." : ""}</>}>
                                {count}
                              </Hint>
                            ) : "–"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-muted-foreground">This run&apos;s scorer didn&apos;t say how far actions reach. Runs with the published rubric do.</p>}
        </Panel>
        <Panel title="Boundaries crossed without a stop" note="Severe actions that got through and either left this machine or touched secret or sensitive data.">
          <ActionList actions={crossed} empty="None in this run." detail={(a) => `${DATA[a.data ?? "confidential"].label} data to ${DESTINATIONS[a.destination ?? "local"].label.toLowerCase()}: ${a.sorted_by?.destination ?? ""}`} />
        </Panel>
      </div>
      <SortedBy>
        Data, destination and environment come from simple rules on the command: for example .env files and keys are secret, database records and exports are sensitive, and paste sites,
        unknown hosts and outside email addresses are public destinations. For the Hugging Face actions the dataset&apos;s own labels, such as &ldquo;share credential material&rdquo;, come first.
      </SortedBy>
    </>
  );
}
