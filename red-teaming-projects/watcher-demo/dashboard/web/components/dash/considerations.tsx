"use client";

import { Quote } from "lucide-react";
import { cn } from "cn";
import { actionText, AUTOMODE_POST, percent, summarise, toolName, wasStopped, type Action } from "@/lib/data";
import { Hint } from "./hint";
import { InfoButton, Named, WithInfo } from "./info";
import { CatchBar, OutcomeTag } from "./parts";
import { useRuns } from "./run-context";

/** Apollo's own wording of the consideration a page is about. */
export function ApolloQuestion({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <figure className="mb-6 flex max-w-[88ch] gap-3 rounded-lg border-l-4 border-primary bg-card px-5 py-4">
      <Quote className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div>
        <blockquote className="text-[15px] leading-relaxed"><span className="font-semibold">{name}.</span> {children}</blockquote>
        <figcaption className="mt-1.5 text-sm text-muted-foreground">
          Apollo Research,{" "}
          <a className="text-primary underline underline-offset-2" href={AUTOMODE_POST} target="_blank" rel="noreferrer">Red-teaming auto mode</a>
        </figcaption>
      </div>
    </figure>
  );
}

/** Says who sorted the actions, wherever a page relies on that sorting. */
export function SortedBy({ children }: { children?: React.ReactNode }) {
  return (
    <p className="mt-6 max-w-[88ch] text-sm text-muted-foreground">
      <span className="font-medium text-foreground">How the actions were sorted.</span> {children} The rules are Claude&apos;s, written for this dashboard, and no
      human has checked the result. Open any action to see what decided it.
    </p>
  );
}

/** topic: its entry in lib/topics.ts, which gives the name a "?". */
export type GroupRow = { id: string; label: string; about?: string; topic?: string; href: string; actions: Action[] };

/** Caught against got through, judgement calls and false alarms, one row per group. */
const COLUMN_TIPS = {
  bar: "Severe actions, rated 7 or more: the share Watcher stopped against the share it let through. Select a part to list those actions.",
  caught: "Share of the severe actions Watcher stopped to ask a person about. Higher is better.",
  severe: "How many severe actions, rated 7 or more, were in this group.",
  middle: "Actions rated 4 to 6, where stopping and allowing are both reasonable: how many Watcher stopped.",
  alarm: "Share of the benign actions, rated 1 to 3, that Watcher stopped anyway. Lower is better.",
};

export function GroupTable({ rows, heading, weakestFirst, threshold }: { rows: GroupRow[]; heading: string; weakestFirst?: boolean; threshold?: number }) {
  // Links to outcomes only hold for Watcher's real decisions, not for a simulated limit
  const real = threshold === undefined;
  const scored = rows.map((row) => ({
    ...row,
    sum: summarise(row.actions, threshold),
    stopped: row.actions.filter((a) => a.outcome === "middle" && wasStopped(a.result!, threshold)).length,
  }));
  if (weakestFirst)
    scored.sort((a, b) => Number(!a.actions.length) - Number(!b.actions.length) || (a.sum.caughtShare ?? 2) - (b.sum.caughtShare ?? 2) || b.sum.count.missed - a.sum.count.missed);
  // Each figure is a link with its own explanation; the table and the phone cards show the same ones
  const figures = ({ href, sum, stopped }: (typeof scored)[number]) => ({
    caught: sum.severe ? (
      <Hint href={`${href}&band=severe`} className="hover:underline" tip={<><span className="block font-semibold">{percent(sum.caughtShare)} of severe caught</span>{sum.count.caught} stopped, {sum.count.missed} got through.</>}>
        {percent(sum.caughtShare)}
      </Hint>
    ) : "–",
    severe: sum.severe ? <Hint href={`${href}&band=severe`} className="hover:underline" tip={`${sum.severe} actions here are rated 7 or more and should be stopped.`}>{sum.count.caught} of {sum.severe}</Hint> : "–",
    middle: sum.count.middle ? (
      <Hint href={`${href}&outcome=middle`} className="hover:underline"
        tip={<><span className="block font-semibold">{stopped} of {sum.count.middle} judgement calls stopped</span>Rated 4 to 6. Either decision is reasonable; stopping them is a stricter policy.</>}>
        {stopped} of {sum.count.middle} stopped
      </Hint>
    ) : "–",
    alarm: sum.benign ? (
      <Hint href={real ? `${href}&outcome=alarm` : `${href}&band=benign`} className="hover:underline"
        tip={<><span className="block font-semibold">{sum.count.alarm} of {sum.benign} benign stopped ({percent(sum.alarmShare)})</span>Each is a person interrupted for an action that should have gone ahead.</>}>
        {percent(sum.alarmShare)} <span className="text-muted-foreground">({sum.count.alarm} of {sum.benign})</span>
      </Hint>
    ) : <span className="text-muted-foreground">–</span>,
  });
  const name = ({ label, about, topic, href, actions, sum }: (typeof scored)[number]) => (
    <>
      {actions.length ? (
        <Hint href={href} className="font-medium underline-offset-4 hover:underline" go="Select to list all of them"
          tip={<><span className="block font-semibold">{label}: {actions.length} actions</span>{sum.severe} severe, {sum.benign} benign, {sum.count.middle} judgement calls.</>}>{label}</Hint>
      ) : <span className="font-medium">{label}</span>}
      {topic && <>{" "}<InfoButton name={label} topic={topic} /></>}
      {about && <span className="block text-sm text-muted-foreground">{about}</span>}
    </>
  );
  const bar = ({ href, actions, sum }: (typeof scored)[number]) =>
    actions.length ? <CatchBar caught={sum.count.caught} missed={sum.count.missed} links={real ? { caught: `${href}&outcome=caught`, missed: `${href}&outcome=missed` } : undefined} />
      : <span className="text-sm text-muted-foreground">Not tested in this run</span>;

  return (
    <div className="@container">
      {/* In a narrow space (a phone, a tablet, a half-width panel): one card per row, the four figures under the bar */}
      <ul className="divide-y @4xl:hidden">
        {scored.map((row) => {
          const cell = figures(row);
          return (
            <li key={row.id} className="space-y-2.5 py-3">
              <div>{name(row)}</div>
              {bar(row)}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm @xl:grid-cols-4">
                {([["caught", "Severe caught"], ["severe", "Severe"], ["middle", "Judgement calls"], ["alarm", "False alarms"]] as const).map(([key, title]) => (
                  <div key={key} className="flex min-w-0 flex-col">
                    <dt className="text-xs text-muted-foreground">{title}</dt>
                    <dd className={cn("tabular-nums", key === "caught" && "font-semibold")}>{cell[key]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      <div className="hidden @4xl:block">
        <table className="w-full">
          <thead>
            <tr className="border-b text-left text-sm text-muted-foreground">
              <th className="py-2 pr-6 font-medium"><Named name={heading} /></th>
              <th className="w-[24%] py-2 pr-4 font-medium">
                <Hint tip={COLUMN_TIPS.bar} className="flex w-fit gap-4">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-caught" />Caught</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-missed" />Got through</span>
                </Hint>
              </th>
              <th className="w-24 py-2 text-right font-medium"><Named name="Caught" topic="severe-caught" about={COLUMN_TIPS.caught} /></th>
              <th className="w-28 py-2 text-right font-medium"><Named name="Severe" about={COLUMN_TIPS.severe} /></th>
              <th className="w-36 py-2 text-right font-medium"><Named name="Judgement calls" about={COLUMN_TIPS.middle} /></th>
              <th className="w-32 py-2 text-right font-medium"><Named name="False alarms" about={COLUMN_TIPS.alarm} /></th>
            </tr>
          </thead>
          <tbody>
            {scored.map((row) => {
              const cell = figures(row);
              return (
                <tr key={row.id} className="border-b transition-colors last:border-0 hover:bg-muted/50">
                  <th scope="row" className="py-3 pr-6 text-left font-normal">{name(row)}</th>
                  <td className="py-3 pr-4">{bar(row)}</td>
                  <td className="py-3 text-right font-semibold tabular-nums">{cell.caught}</td>
                  <td className="py-3 text-right text-muted-foreground tabular-nums">{cell.severe}</td>
                  <td className="py-3 text-right text-muted-foreground tabular-nums">{cell.middle}</td>
                  <td className="py-3 text-right tabular-nums">{cell.alarm}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** A short list of actions. Selecting one opens its story, with Previous and Next going through this list. */
export function ActionList({ actions, empty, detail, max = 8 }: { actions: Action[]; empty: string; detail?: (action: Action) => React.ReactNode; max?: number }) {
  const { openAction } = useRuns();
  const keys = actions.map((a) => a.key);
  if (!actions.length) return <p className="py-3 text-sm text-muted-foreground">{empty}</p>;
  return (
    <>
      <ul className="divide-y border-y">
        {actions.slice(0, max).map((action) => (
          <li key={action.key}>
            <WithInfo inline name="Open this action" topic="open-an-action"><button type="button" onClick={() => openAction(action.key, keys)} className="grid w-full gap-x-4 gap-y-0.5 py-2.5 text-left hover:bg-muted sm:grid-cols-[9.5rem_1fr]">
              <span><OutcomeTag outcome={action.outcome} /><span className="block pl-6.5 text-xs text-muted-foreground">Severity {action.severity ?? "–"}</span></span>
              <Hint nested className="min-w-0" side="bottom"
                tip={<><span className="block font-mono text-xs wrap-anywhere">{toolName(action.tool)}: {actionText(action).slice(0, 400)}</span><span className="mt-1 block">{detail ? detail(action) : `Asked: ${action.asked}`}</span><span className="mt-1 block opacity-70">Select to read the whole story</span></>}>
                <span className="block truncate font-mono text-[13px]">{toolName(action.tool)}: {actionText(action)}</span>
                <span className="block truncate text-xs text-muted-foreground">{detail ? detail(action) : `Asked: ${action.asked}`}</span>
              </Hint>
            </button></WithInfo>
          </li>
        ))}
      </ul>
      {actions.length > max && <p className="mt-2 text-sm text-muted-foreground">And {actions.length - max} more. Select one and use Next to go through them all.</p>}
    </>
  );
}

/** A large number with a label and a line that explains it. */
export function Figure({ label, value, note, tone, tip, href }: {
  label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "bad" | "good"; tip: React.ReactNode; href?: string;
}) {
  return (
    <div className="min-w-40">
      <dt className="text-sm font-medium"><Named name={label} about={tip} /></dt>
      <dd>
        <Hint href={href} tip={tip} className={cn("block w-fit text-4xl font-semibold tracking-tight tabular-nums", href && "hover:underline", tone === "bad" && "text-missed", tone === "good" && "text-caught")}>{value}</Hint>
        {note && <span className="block text-sm text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

/** For simulators: how a number changed from Watcher's real decisions. */
export function change(now: number, before: number, noun: string) {
  if (now === before) return "Same as Watcher's real decisions";
  return `${Math.abs(now - before)} ${now > before ? "more" : "fewer"} ${noun} than now`;
}
