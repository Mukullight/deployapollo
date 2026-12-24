"use client";

import { cn } from "cn";
import { heat } from "@/lib/format";
import { Hint } from "./hint";
import { InfoButton, Named } from "./info";

/** A row or a column; info gives its name a "?". */
export interface HeatHead { id: string; label: string; href?: string; info?: { name: string; about?: React.ReactNode; topic?: string } }
export interface HeatCell { share: number | null; text: string; tip: React.ReactNode; href?: string; strong?: boolean; muted?: boolean; go?: string }

/**
 * Rows by columns of shares, one hue from light to dark. Every cell shows its number, explains itself on hover and,
 * with href, opens the samples behind it. Wide grids scroll sideways; row names stay put.
 */
export function Heatmap({ rows, columns, cell, corner, topic, color, rowTip, columnTip }: {
  rows: HeatHead[]; columns: HeatHead[];
  cell: (row: string, column: string) => HeatCell | null; corner?: string; topic?: string; color?: string;
  rowTip?: (row: string) => React.ReactNode; columnTip?: (column: string) => React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto pb-1">
      <table className="border-separate border-spacing-[2px] text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-card px-2 text-left align-bottom font-medium text-muted-foreground">{corner && <Named name={corner} topic={topic} />}</th>
            {columns.map((c) => (
              <th key={c.id} className="h-32 min-w-9 text-center align-bottom font-normal">
                <Hint tip={columnTip?.(c.id) ?? c.label} href={c.href} side="top"
                  className="mx-auto inline-block max-h-32 truncate py-1 text-muted-foreground [writing-mode:vertical-rl] hover:text-foreground">
                  <span className="inline-block rotate-180">{c.label}</span>
                </Hint>
                {c.info && <InfoButton {...c.info} className="mx-auto mt-0.5 mb-1 grid" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th className={cn("sticky left-0 z-10 max-w-44 bg-card pr-2 text-left font-normal", r.info && "sm:max-w-64")}>
                <span className="flex items-center gap-1">
                  <Hint tip={rowTip?.(r.id) ?? r.label} href={r.href} side="right" className="block min-w-0 truncate hover:underline">{r.label}</Hint>
                  {r.info && <InfoButton {...r.info} />}
                </span>
              </th>
              {columns.map((c) => {
                const value = cell(r.id, c.id);
                if (!value) return <td key={c.id} className="h-8 min-w-9 rounded-[4px] bg-muted/40" aria-label="not applicable" />;
                return (
                  <td key={c.id} className="h-8 min-w-9 p-0">
                    <Hint tip={value.tip} href={value.href} go={value.go ?? "Select to list them"} label={`${r.label}, ${c.label}: ${value.text}`}
                      className={cn("grid size-full min-h-8 place-items-center rounded-[4px] px-1 font-mono text-[11px] tabular-nums ring-inset hover:ring-2 hover:ring-foreground/60",
                        value.strong && "font-semibold ring-1 ring-foreground/40", !value.share && "text-muted-foreground", value.muted && "bg-muted/60")}
                      style={{ background: value.share ? heat(value.share, color) : undefined }}>
                      {value.text}
                    </Hint>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The colour scale under a heatmap. */
export function HeatLegend({ label, color }: { label: string; color?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>0%</span>
      <span className="flex h-2.5 w-40 overflow-hidden rounded-full ring-1 ring-foreground/10">
        {[0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 1].map((v) => <span key={v} className="flex-1" style={{ background: heat(v, color) }} />)}
      </span>
      <span>100%</span>
      <span className="ml-1">{label}</span>
    </div>
  );
}
