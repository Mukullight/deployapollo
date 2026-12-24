"use client";

import { cn } from "cn";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sourceName, when } from "@/lib/format";
import type { Target } from "@/lib/api";
import type { RunSummary, Split } from "@/lib/types";
import { WithInfo } from "./info";
import { FieldName } from "./parts";

const TIER1 = "tier1";

/** Which recorded answers to replay: a finished run's, or tier 1 alone on the whole of the chosen datasets. */
export function TargetPicker({ target, onChange, runs, sources }: {
  target: Target; onChange: (target: Target) => void; runs: RunSummary[]; sources: string[];
}) {
  // A run that reached Kaggle may hold answers even if it failed or was stopped part-way
  const usable = runs.filter((run) => run.status !== "sending" && run.status !== "queued");
  const items = [{ value: TIER1, label: "Tier 1 only, on all the data" },
    ...usable.map((run) => ({ value: run.id, label: `${run.name} · ${run.mode} · ${when(run.created)}` }))];
  const value = target.runId ?? TIER1;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <FieldName name="Answers to replay" about="A run's recorded tier-2 and tier-3 answers, or tier 1 alone (it runs here, so it covers every sample). Tier 1 is always scored with the current monitors." />
        <Select value={value} onValueChange={(v) => onChange({ ...target, runId: v === TIER1 || !v ? null : String(v) })}>
          <SelectTrigger className="h-8 w-80 max-w-full bg-background text-sm" aria-label="Answers to replay">
            <SelectValue>{items.find((item) => item.value === value)?.label ?? "A run that is gone"}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <FieldName name="Half" about="Pairs are split in two halves at random. Choose policies on the tune half and report the test half, so the numbers are not tuned to the data they report on." />
        <div className="flex gap-1" role="group" aria-label="Half of the data">
          {(["tune", "test", "both"] as Split[]).map((split) => (
            <WithInfo key={split} inline name={split === "both" ? "Both halves" : split === "tune" ? "Tune half" : "Test half"} topic={`half-${split}`} on={target.split === split}><button type="button" onClick={() => onChange({ ...target, split })} aria-pressed={target.split === split}
              className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", target.split === split && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
              {split === "both" ? "Both" : `${split[0].toUpperCase()}${split.slice(1)} half`}
            </button></WithInfo>
          ))}
        </div>
      </div>
      {!target.runId && (
        <div className="space-y-1">
          <FieldName name="Datasets" />
          <div className="flex gap-1" role="group" aria-label="Datasets">
            {sources.map((source) => {
              const on = target.sources.includes(source);
              return (
                <WithInfo key={source} inline name={sourceName(source)} topic={`source-${source}`} on={on}><button type="button" aria-pressed={on}
                  onClick={() => { const next = on ? target.sources.filter((s) => s !== source) : [...target.sources, source]; if (next.length) onChange({ ...target, sources: next }); }}
                  className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", on && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
                  {sourceName(source)}
                </button></WithInfo>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export interface Scope { sources: string[]; split: Split }
export const SCOPE_KEY = "security-cascade:scope";

/** Which samples a tier-1 analysis covers: a half of the data and the datasets. Tier 1 needs no run. */
export function ScopePicker({ scope, onChange, sources }: { scope: Scope; onChange: (scope: Scope) => void; sources: string[] }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <FieldName name="Half" about="Choose thresholds on the tune half, then check them on the test half, so the numbers you report are not tuned to the data they report on." />
        <div className="flex gap-1" role="group" aria-label="Half of the data">
          {(["tune", "test", "both"] as Split[]).map((split) => (
            <WithInfo key={split} inline name={split === "both" ? "Both halves" : split === "tune" ? "Tune half" : "Test half"} topic={`half-${split}`} on={scope.split === split}><button type="button" onClick={() => onChange({ ...scope, split })} aria-pressed={scope.split === split}
              title={split === "tune" ? "The half for choosing thresholds" : split === "test" ? "The half for reporting" : "Every pair"}
              className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", scope.split === split && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
              {split === "both" ? "Both" : `${split[0].toUpperCase()}${split.slice(1)} half`}
            </button></WithInfo>
          ))}
        </div>
      </div>
      <div className="space-y-1">
        <FieldName name="Datasets" />
        <div className="flex gap-1" role="group" aria-label="Datasets">
          {sources.map((source) => {
            const on = scope.sources.includes(source);
            return (
              <WithInfo key={source} inline name={sourceName(source)} topic={`source-${source}`} on={on}><button type="button" aria-pressed={on} title={on ? `Leave out ${sourceName(source)}` : `Include ${sourceName(source)}`}
                onClick={() => { const next = on ? scope.sources.filter((s) => s !== source) : [...scope.sources, source]; if (next.length) onChange({ ...scope, sources: next }); }}
                className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", on && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
                {sourceName(source)}
              </button></WithInfo>
            );
          })}
        </div>
      </div>
    </div>
  );
}
