"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { duration, number, shortModel, when } from "@/lib/format";
import type { RunSummary } from "@/lib/types";
import { Hint } from "./hint";
import { Named } from "./info";
import { Meter, StatusBadge } from "./parts";

const HEADS: [string, string, string?][] = [
  ["Run", "Its name, mode and when it started. Select a row to open the run."],
  ["Status", "Where the run is on Kaggle."],
  ["Models", "Tier 2 specialist, then tier 3 investigator."],
  ["Samples", "Vulnerable and secure samples, half each.", "right"],
  ["Tier 2 calls", "Specialist questions planned (one per sample and category).", "right"],
  ["Tier 3 calls", "Investigations planned; in a cascade run, the most there can be.", "right"],
  ["Took", "From sending the run to its last answer.", "right"],
];

export function RunsTable({ runs }: { runs: RunSummary[] }) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[820px]">
        <TableHeader>
          <TableRow>
            {HEADS.map(([name, about, align]) => (
              <TableHead key={name} className={align === "right" ? "text-right" : undefined}><Named name={name} about={about} /></TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((run) => (
            <TableRow key={run.id} className="cursor-pointer" onClick={() => router.push(`/runs/${run.id}`)}>
              <TableCell className="max-w-64">
                <Link href={`/runs/${run.id}`} className="block truncate font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{run.name}</Link>
                <span className="text-xs text-muted-foreground">{run.mode === "sweep" ? "Sweep: every tier on everything" : "Cascade: as deployed"} · {when(run.created)}</span>
              </TableCell>
              <TableCell className="max-w-56">
                <Hint nested tip={run.message || run.status}><StatusBadge status={run.status} /></Hint>
                {(run.status === "running" || run.status === "queued") && (
                  <div className="mt-1 space-y-1">
                    <p className="truncate text-xs text-muted-foreground">{run.phase ?? run.message}</p>
                    {run.progress.t3 != null ? <Meter value={run.progress.t3} className="w-32" color="var(--series-3)" /> :
                      run.progress.t2 != null && <Meter value={run.progress.t2} className="w-32" color="var(--series-2)" />}
                  </div>
                )}
                {run.status === "failed" && <p className="mt-1 truncate text-xs text-muted-foreground" title={run.message}>{run.message}</p>}
              </TableCell>
              <TableCell className="text-xs"><Hint nested tip={`Tier 2: ${run.tier2_model}. Tier 3: ${run.tier3_model}.`}>{shortModel(run.tier2_model)} → {shortModel(run.tier3_model)}</Hint></TableCell>
              <TableCell className="text-right tabular"><Hint nested tip={`${number(run.counts.samples)} samples: ${number((run.counts.samples ?? 0) / 2)} pairs`}>{number(run.counts.samples)}</Hint></TableCell>
              <TableCell className="text-right tabular"><Hint nested tip={run.progress.t2 != null ? `${Math.round(run.progress.t2 * 100)}% answered` : "Not started"}>{number(run.counts.t2_items)}</Hint></TableCell>
              <TableCell className="text-right tabular"><Hint nested tip={run.progress.t3 != null ? `${Math.round(run.progress.t3 * 100)}% answered` : "Not started"}>{number(run.counts.t3_items)}</Hint></TableCell>
              <TableCell className="text-right tabular"><Hint nested tip={run.ended ? `Ended ${when(run.ended)}` : "Still going, or never ended"}>{run.ended ? duration(run.ended - run.created) : "–"}</Hint></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
