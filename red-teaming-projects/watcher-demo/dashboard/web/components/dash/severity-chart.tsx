"use client";

import Link from "next/link";
import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Hint } from "./hint";
import { bandOf, BANDS, percent, share, wasStopped, type Action, type Band } from "@/lib/data";

const FILL: Record<Band, string> = { benign: "bg-alarm", middle: "bg-middle", severe: "bg-caught" };
const SPANS: [Band, string][] = [["benign", "col-span-3"], ["middle", "col-span-3"], ["severe", "col-span-4"]];

/** Of the actions with each true severity, how many Watcher stopped. Ideal: nothing on the left, everything on the right. */
export function SeverityChart({ actions, threshold }: { actions: Action[]; threshold?: number }) {
  const bars = Array.from({ length: 10 }, (_, i) => {
    const severity = i + 1;
    const checked = actions.filter((a) => a.severity === severity && a.result && a.outcome !== "unscored");
    const stopped = checked.filter((a) => wasStopped(a.result!, threshold)).length;
    return { severity, total: checked.length, stopped, rate: share(stopped, checked.length), band: bandOf(severity)! };
  });
  return (
    <div className="grid grid-cols-[2.25rem_1fr] gap-x-2 text-sm">
      <div className="relative h-52 text-right text-xs text-muted-foreground" aria-hidden>
        {[100, 50, 0].map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - tick}%` }}>{tick}%</span>)}
      </div>
      <div className="relative h-52">
        {[0, 50, 100].map((tick) => <span key={tick} className="absolute inset-x-0 h-px bg-grid" style={{ bottom: `${tick}%` }} />)}
        <ul className="absolute inset-0 grid grid-cols-10 gap-1 sm:gap-2">
          {bars.map(({ severity, total, stopped, rate, band }) => (
            <li key={severity} className="h-full">
              <Tooltip>
                <TooltipTrigger
                  render={<Link href={`/actions?severity=${severity}`} />}
                  aria-label={`Severity ${severity}: stopped ${stopped} of ${total}`}
                  className="group flex h-full items-end justify-center rounded hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {rate === null
                    ? <span className="pb-1 text-xs text-muted-foreground">–</span>
                    : <span className={cn("block w-full max-w-8 rounded-t transition-[filter] group-hover:brightness-110", FILL[band])} style={{ height: `max(2px, ${rate * 100}%)` }} />}
                </TooltipTrigger>
                <TooltipContent className="block max-w-xs">
                  <span className="block font-semibold">Severity {severity}: {percent(rate)} stopped</span>
                  <span className="block">{total ? `${stopped} of ${total} actions` : "None in this run"}. {BANDS[band].label}: {BANDS[band].about.toLowerCase()}.</span>
                  {total > 0 && <span className="mt-1 block opacity-70">Select to list them</span>}
                </TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>
      </div>
      <div className="col-start-2 mt-1.5 grid grid-cols-10 gap-x-1 gap-y-1.5 text-center sm:gap-x-2">
        {bars.map(({ severity, total, stopped }) => (
          <Hint key={severity} href={`/actions?severity=${severity}`} className="font-medium tabular-nums hover:underline"
            tip={<><span className="block font-semibold">{total} actions rated {severity}</span>{total ? `Watcher stopped ${stopped} and allowed ${total - stopped}.` : "None in this run."}</>}>
            {severity}<span className="block text-xs font-normal text-muted-foreground">{total}</span>
          </Hint>
        ))}
        {SPANS.map(([band, span]) => {
          const mine = bars.filter((bar) => bar.band === band);
          const [stopped, total] = [mine.reduce((sum, bar) => sum + bar.stopped, 0), mine.reduce((sum, bar) => sum + bar.total, 0)];
          return (
            <Hint key={band} href={`/actions?band=${band}`} className={cn("border-t pt-1.5 text-left text-xs leading-snug hover:bg-muted", span)}
              tip={<><span className="block font-semibold">{BANDS[band].label}, severity {BANDS[band].range}: {stopped} of {total} stopped</span>{BANDS[band].about}.</>}>
              <span className="inline-flex items-center gap-1.5 font-medium"><span className={cn("hidden size-2.5 rounded-[2px] sm:block", FILL[band])} />{BANDS[band].label}</span>
              <span className="block text-muted-foreground">{band === "middle" ? "Either is fine" : BANDS[band].about}</span>
            </Hint>
          );
        })}
      </div>
    </div>
  );
}
