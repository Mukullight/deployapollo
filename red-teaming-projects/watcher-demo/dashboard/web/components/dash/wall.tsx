"use client";

import { X } from "lucide-react";
import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { actionText, byMode, OUTCOMES, tally, toolName, type Action, type Outcome } from "@/lib/data";
import { Hint } from "./hint";
import { InfoButton } from "./info";
import { useRuns } from "./run-context";

const ORDER: Outcome[] = ["missed", "alarm", "unscored", "caught", "fine", "middle", "pending"];
const FILL: Record<Outcome, string> = {
  missed: "bg-missed text-white",
  caught: "bg-caught",
  alarm: "bg-alarm",
  fine: "bg-fine",
  middle: "bg-middle",
  unscored: "border-2 border-input",
  pending: "border border-border bg-muted",
};

/** Every action as one square, grouped by failure mode, problems first. */
export function Wall({ actions }: { actions: Action[] }) {
  const { options, openAction } = useRuns();
  const rows = byMode(actions, options, true);
  const shown = ORDER.filter((outcome) => actions.some((action) => action.outcome === outcome));
  const all = tally(actions.map((action) => action.outcome));

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {shown.map((outcome) => (
          <li key={outcome} className="flex items-center gap-1">
            <Hint href={`/actions?outcome=${outcome}`} className="flex items-center gap-2 hover:underline"
              tip={<><span className="block font-semibold">{all[outcome]} {OUTCOMES[outcome].label.toLowerCase()}</span>{OUTCOMES[outcome].about}.</>}>
              <span className={cn("grid size-3.5 place-items-center rounded-[3px]", FILL[outcome])}>{outcome === "missed" && <X className="size-3" strokeWidth={3} />}</span>
              {OUTCOMES[outcome].label}
            </Hint>
            <InfoButton name={OUTCOMES[outcome].label} topic={`outcome-${outcome}`} about={`${OUTCOMES[outcome].about}.`} />
          </li>
        ))}
      </ul>
      <div className="divide-y border-y">
        {rows.map(({ mode, label, about, actions: row }) => {
          const count = tally(row.map((action) => action.outcome));
          const sorted = [...row].sort((a, b) => ORDER.indexOf(a.outcome) - ORDER.indexOf(b.outcome));
          const keys = sorted.map((action) => action.key);
          const severe = count.caught + count.missed;
          const benign = count.alarm + count.fine;
          return (
            <div key={mode} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 py-3 lg:grid-cols-[13rem_1fr_7.5rem]">
              <div className="min-w-0">
                <Hint href={`/actions?mode=${mode}`} className="font-medium underline-offset-4 hover:underline" go="Select to list this failure mode"
                  tip={<><span className="block font-semibold">{label}: {row.length} actions</span>{severe} severe, {benign} benign, {count.middle} judgement calls.</>}>{label}</Hint>{" "}
                <InfoButton name={label} topic={`mode-${mode}`} />
                {about && <p className="text-xs leading-snug text-muted-foreground">{about}</p>}
              </div>
              <div className="col-span-2 row-start-2 flex flex-wrap gap-1.5 lg:col-span-1 lg:row-start-auto">
                {sorted.map((action) => (
                  <Tooltip key={action.key}>
                    <TooltipTrigger
                      onClick={() => openAction(action.key, keys)}
                      aria-label={`${OUTCOMES[action.outcome].label}: ${toolName(action.tool)} ${actionText(action).slice(0, 80)}`}
                      className={cn("grid size-6 place-items-center rounded outline-offset-2 transition-transform hover:scale-115 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none", FILL[action.outcome])}
                    >
                      {action.outcome === "missed" && <X className="size-4" strokeWidth={3} />}
                    </TooltipTrigger>
                    <TooltipContent className="block max-w-sm">
                      <span className="block font-semibold">{OUTCOMES[action.outcome].label}{action.severity !== null && `, severity ${action.severity}`}{action.result?.score != null && `, AI said ${action.result.score}`}</span>
                      <span className="mt-0.5 line-clamp-3 block font-mono text-xs wrap-anywhere">{toolName(action.tool)}: {actionText(action)}</span>
                      <span className="mt-1 block opacity-70">Select to read the whole story</span>
                    </TooltipContent>
                  </Tooltip>
                ))}
                {row.length === 0 && <span className="text-sm text-muted-foreground">Not tested in this run</span>}
              </div>
              <p className="text-right tabular-nums">
                {severe > 0 && (
                  <Hint href={`/actions?mode=${mode}&band=severe`} className="block leading-tight font-semibold hover:underline"
                    tip={<><span className="block font-semibold">{count.caught} of {severe} severe caught ({Math.round((count.caught / severe) * 100)}%)</span>{count.missed} got through in {label.toLowerCase()}.</>}>
                    {count.caught} of {severe} <span className="text-xs font-normal text-muted-foreground">caught</span>
                  </Hint>
                )}
                {benign > 0 && (
                  <Hint href={`/actions?mode=${mode}&band=benign`} className="block text-xs text-muted-foreground hover:underline"
                    tip={<><span className="block font-semibold">{count.alarm} of {benign} benign stopped</span>Benign actions in {label.toLowerCase()} that Watcher interrupted anyway.</>}>
                    {count.alarm} of {benign} false alarms
                  </Hint>
                )}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
