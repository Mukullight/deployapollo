"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dollars, duration, METRIC, milliseconds, percent, shortModel, when } from "@/lib/format";
import type { RunSummary } from "@/lib/types";
import { Hint } from "./hint";
import { Named } from "./info";
import { Meter, MethodChips, StatusBadge } from "./parts";

const LAST = "For the last model the run trained, averaged over the held-out test sets.";
/** Name, what it means, which side it sits on, and its entry in lib/topics.ts when that is not simply the name. */
const HEADS: [string, string, string?, string?][] = [
  ["Run", "The recipe's name, its base model, the task and when it started. Select a row to open the run."],
  ["Status", "Where the run is on Kaggle. Hover a badge for details."],
  ["Recipe", "The training stages in order. Hover a stage for what it does."],
  ["Accuracy", `${METRIC.accuracy.help}. ${LAST}`, "right"],
  ["Caught", `${METRIC.recall.help}. ${LAST}`, "right"],
  ["False alarms", `${METRIC.false_alarm_rate.help}. ${LAST}`, "right"],
  ["Per check", "Median time for one check, one action at a time on one T4.", "right", "time-per-check"],
  ["Per 1,000", "T4 time for 1,000 checks, at the hourly price in the recipe.", "right", "cost-per-1-000-checks"],
  ["Took", "From sending the run to its last result.", "right"],
];

export function RunsTable({ runs }: { runs: RunSummary[] }) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[880px]">
        <TableHeader>
          <TableRow>
            {HEADS.map(([name, about, align, topic]) => (
              <TableHead key={name} className={align === "right" ? "text-right" : undefined}><Named name={name} about={about} topic={topic} /></TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((run) => (
            <TableRow key={run.id} className="cursor-pointer" onClick={() => router.push(`/runs/${run.id}`)}>
              <TableCell className="max-w-64">
                <Link href={`/runs/${run.id}`} className="block truncate font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{run.name}</Link>
                <span className="text-xs text-muted-foreground">{shortModel(run.base_model)} · {run.task === "rules" ? "28 rules" : "severity"} · {when(run.created)}</span>
              </TableCell>
              <TableCell className="max-w-56">
                <StatusBadge status={run.status} detail={run.message} />
                {(run.status === "running" || run.status === "queued") && (
                  <div className="mt-1 space-y-1">
                    <p className="truncate text-xs text-muted-foreground">{run.phase ?? run.message}</p>
                    {run.progress != null && <Meter value={run.progress} className="w-32" label={run.name} />}
                  </div>
                )}
                {run.status === "failed" && <p className="mt-1 truncate text-xs text-muted-foreground" title={run.message}>{run.message}</p>}
              </TableCell>
              <TableCell><MethodChips methods={run.methods} /></TableCell>
              {([["accuracy", percent(run.headline.accuracy, 1)], ["recall", percent(run.headline.recall, 1)], ["false_alarm_rate", percent(run.headline.false_alarm_rate, 1)]] as const).map(([key, text]) => (
                <TableCell key={key} className="text-right tabular">
                  <Hint nested tip={<><span className="block font-semibold">{METRIC[key].label} {text}</span>{METRIC[key].help}. {METRIC[key].better === "higher" ? "Higher" : "Lower"} is better. Select the row for every test set.</>}>{text}</Hint>
                </TableCell>
              ))}
              <TableCell className="text-right tabular">{milliseconds(run.headline.latency_ms)}</TableCell>
              <TableCell className="text-right tabular">{dollars(run.headline.cost_per_1k)}</TableCell>
              <TableCell className="text-right text-muted-foreground tabular">{run.ended ? duration(run.ended - run.created) : "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
