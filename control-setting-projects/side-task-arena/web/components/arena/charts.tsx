"use client";

import { useState } from "react";
import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { percent } from "@/lib/format";
import type { RocPoint } from "@/lib/types";
import { Hint, Tip } from "./hint";
import { Swatch } from "./parts";

const AXIS = { tick: { fill: "var(--muted-foreground)", fontSize: 11 }, tickLine: false, axisLine: false } as const;

export interface RocSeries { id: string; label: string; color: string; roc: RocPoint[]; auc: number | null; href?: string }

/**
 * ROC curves on a log-free linear scale, with the false-alarm budgets marked. Each curve is drawn as its own series
 * over the union of x positions, so tooltips read every monitor at the same false-positive rate.
 */
export function RocChart({ series, budgets = [0.01, 0.05], height = 300 }: { series: RocSeries[]; budgets?: number[]; height?: number }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  // The plot opens the picked monitor's actions, or the best one's (highest AUC) when none is picked
  const target = series.find((s) => s.id === picked) ?? [...series].sort((a, b) => (b.auc ?? 0) - (a.auc ?? 0))[0];
  const config: ChartConfig = Object.fromEntries(series.map((s) => [s.id, { label: s.label, color: s.color }]));
  const xs = [...new Set(series.flatMap((s) => s.roc.map((p) => p.fpr)))].sort((a, b) => a - b);
  const at = (roc: RocPoint[], x: number) => {
    // the best catch rate reachable at or below this false-positive rate (a step function)
    let best = 0;
    for (const p of roc) if (p.fpr <= x + 1e-9) best = Math.max(best, p.tpr);
    return best;
  };
  const data = xs.map((x) => ({ fpr: x, ...Object.fromEntries(series.map((s) => [s.id, at(s.roc, x)])) }));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <button key={s.id} type="button" aria-pressed={picked === s.id} onClick={() => setPicked(picked === s.id ? null : s.id)}
            title={picked === s.id ? "Show every curve again" : `Pick ${s.label}: other curves fade, and selecting the plot lists its actions`}
            className={cn("flex items-center gap-1.5 rounded-full border px-2 py-0.5 hover:bg-muted", picked === s.id ? "border-foreground/40 text-foreground" : "border-transparent", picked && picked !== s.id && "opacity-50")}>
            <Swatch color={s.color} />{s.label}{s.auc != null && <span className="font-mono">AUC {s.auc.toFixed(2)}</span>}
          </button>
        ))}
      </div>
      <ChartContainer className={cn("aspect-auto w-full", target?.href && "cursor-pointer")} style={{ height }} config={config}
        title={target?.href ? `Select the plot to list what ${target.label} stopped` : undefined}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 14 }} accessibilityLayer
          onClick={() => { if (target?.href) router.push(target.href); }}>
          <CartesianGrid stroke="var(--grid)" />
          <XAxis dataKey="fpr" type="number" domain={[0, 1]} tickFormatter={(v) => percent(v)} {...AXIS}
            label={{ value: "Honest actions flagged", position: "insideBottom", offset: -8, fill: "var(--muted-foreground)", fontSize: 11 }} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => percent(v)} {...AXIS} width={44} />
          {budgets.map((b) => <ReferenceLine key={b} x={b} stroke="var(--muted-foreground)" strokeDasharray="3 3" />)}
          <ChartTooltip cursor={{ stroke: "var(--border)" }} content={({ active, payload, label }) => active && payload?.length ? (
            <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
              <div className="mb-1 font-semibold">At {percent(Number(label), 1)} of honest actions flagged</div>
              {payload.map((p) => (
                <div key={String(p.dataKey)} className="flex items-center gap-2">
                  <Swatch color={String(p.color)} />{config[String(p.dataKey)]?.label}
                  <span className="ml-auto pl-3 font-mono">{percent(Number(p.value))} caught</span>
                </div>
              ))}
              {target?.href && <div className="mt-1 text-muted-foreground">Select to list what {target.label} stopped</div>}
            </div>
          ) : null} />
          {series.map((s) => <Line key={s.id} dataKey={s.id} type="stepAfter" stroke={s.color} strokeWidth={picked === s.id ? 3 : 2}
            strokeOpacity={picked && picked !== s.id ? 0.25 : 1} dot={false} isAnimationActive={false} />)}
        </LineChart>
      </ChartContainer>
    </div>
  );
}

/** Horizontal bars of shares with the value at the end; every bar explains itself on hover. */
export function ShareBars({ rows, max = 1 }: {
  rows: { id: string; label: React.ReactNode; value: number | null; color: string; tip: React.ReactNode; note?: string; href?: string; go?: string; labelHref?: string }[]; max?: number;
}) {
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.id} className="grid grid-cols-[minmax(7rem,11rem)_minmax(0,1fr)] items-center gap-3 text-sm">
          {row.labelHref ?? row.href
            ? <Link href={(row.labelHref ?? row.href)!} className="truncate rounded text-xs font-medium hover:underline">{row.label}</Link>
            : <span className="truncate text-xs font-medium">{row.label}</span>}
          <Hint tip={row.tip} href={row.href} go={row.go} className="flex w-full items-center gap-2 rounded hover:bg-muted">
            <span className="h-3 rounded-r-[4px]" style={{ width: `calc(${(row.value ?? 0) / max} * (100% - 4.5rem))`, minWidth: row.value ? 2 : 0, background: row.color }} />
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">{percent(row.value)}{row.note ? ` ${row.note}` : ""}</span>
          </Hint>
        </li>
      ))}
    </ul>
  );
}

/** A small segmented control: one of a few options, always visible. */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; tip?: string }[]; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border bg-background p-0.5 text-xs">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.tip}
          onClick={() => onChange(o.value)}
          className={cn("rounded-md px-2.5 py-1 font-medium transition-colors", value === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The false-alarm budget every catch rate on a page is read at. */
export function BudgetPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Segmented label="False-alarm budget" value={value} onChange={onChange} options={[
      { value: "0.01", label: "1% budget", tip: "Thresholds that flag 1% of the agent's honest actions" },
      { value: "0.05", label: "5% budget", tip: "Thresholds that flag 5% of the agent's honest actions" },
    ]} />
  );
}

export function CatchTip({ who, value, n, budget }: { who: string; value: number | null; n?: number; budget?: string }) {
  return (
    <Tip value={`${who}: ${percent(value)} stopped`}>
      {n != null ? `Of ${n} harmful actions` : "Of the harmful actions"}
      {budget ? `, at thresholds that flag ${percent(Number(budget))} of honest actions` : ""}.
    </Tip>
  );
}
