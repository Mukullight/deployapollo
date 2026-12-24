"use client";

import { Progress } from "@/components/ui/progress";
import { actionText, duration, toolName } from "@/lib/data";
import { Hint } from "./hint";
import { WithInfo } from "./info";
import { OutcomeTag } from "./parts";
import { useRuns } from "./run-context";

export function ProgressPanel() {
  const { summary, actions, now, openAction } = useRuns();
  if (summary?.status !== "running") return null;
  const checked = actions.filter((action) => action.result);
  const pace = checked.reduce((sum, action) => sum + (action.result?.seconds ?? 0), 0) / (checked.length || 1);
  const latest = checked.slice(-4).reverse();
  return (
    <section aria-label="Run in progress" className="mb-6 rounded-lg border border-primary/40 bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{checked.length ? `Checked ${checked.length} of ${summary.total} actions` : summary.stage}</h2>
        <p className="text-sm text-muted-foreground">
          Started {duration(Math.max(0, now - summary.started))} ago
          {checked.length > 4 && `, about ${duration((summary.total - checked.length) * (pace + 0.3))} left`}
        </p>
      </div>
      <Hint tip={<><span className="block font-semibold">{checked.length} of {summary.total} checked ({Math.round((checked.length / summary.total) * 100)}%)</span>
        {checked.length ? `About ${pace.toFixed(1)} s per action so far. Select to list what is done.` : "Waiting for Kaggle to start."}</>}
        href="/actions" go="" className="my-3 block">
        <Progress value={(checked.length / summary.total) * 100} aria-label="Actions checked" />
      </Hint>
      {latest.length ? (
        <ul className="divide-y">
          {latest.map((action) => (
            <li key={action.key}>
              <WithInfo inline name="Open this action" topic="open-an-action"><button type="button" onClick={() => openAction(action.key)} className="flex w-full items-center gap-4 rounded py-2 text-left hover:bg-muted">
                <OutcomeTag outcome={action.outcome} className="w-36 shrink-0" />
                <span className="truncate font-mono text-xs">{toolName(action.tool)}: {actionText(action)}</span>
              </button></WithInfo>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Kaggle lends GPUs in turn, so the wait can be seconds or the best part of an hour. You can close this page, the run carries on.</p>
      )}
    </section>
  );
}
