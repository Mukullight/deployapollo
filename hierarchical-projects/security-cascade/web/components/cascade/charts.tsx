"use client";

import { CartesianGrid, Scatter, ScatterChart, XAxis, YAxis, ZAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { dollars, number, percent, REFERENCE, SERIES, SIDE } from "@/lib/format";
import type { FrontierPoint, Policy, Simulation } from "@/lib/types";
import type { Target } from "@/lib/api";
import { Hint, Tip } from "./hint";
import { useOpenOn } from "./open-on";
import { Swatch } from "./parts";

const AXIS = { tick: { fill: "var(--muted-foreground)", fontSize: 11 }, tickLine: false, axisLine: false } as const;

/** How many vulnerable and secure samples are still in play at each step of the cascade. */
export function Funnel({ stages, target }: { stages: Simulation["funnel"]; target?: Target }) {
  const open = useOpenOn(target);
  const top = Math.max(1, ...stages.map((s) => Math.max(s.vulnerable, s.secure)));
  const first = stages[0];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {(["vulnerable", "secure"] as const).map((side) => (
          <span key={side} className="flex items-center gap-1.5"><Swatch color={SIDE[side].color} />{SIDE[side].label} samples</span>
        ))}
      </div>
      <ul className="space-y-3">
        {stages.map((stage) => (
          <li key={stage.stage} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)]">
            <span className="text-xs font-medium">{stage.stage}</span>
            <span className="space-y-1">
              {(["vulnerable", "secure"] as const).map((side) => {
                const value = stage[side];
                const share = first[side] ? value / first[side] : 0;
                return (
                  <Hint key={side} className="flex w-full items-center gap-2 rounded hover:bg-muted"
                    onClick={open.enabled ? () => open.go(stage.stage === "Alert raised" ? `/alerts?view=${side === "vulnerable" ? "caught" : "false-alarm"}` : "/alerts?view=all") : undefined}
                    go={stage.stage === "Alert raised" ? `Select to list the ${side === "vulnerable" ? "catches" : "false alarms"}` : "Select to list every sample and where it stopped"}
                    tip={
                    <Tip value={`${number(value)} ${side} samples (${percent(share)})`}>
                      {stage.stage === "All samples" ? "Every sample the replay covers." :
                        `Of the ${number(first[side])} ${side} samples, these reached "${stage.stage.toLowerCase()}".`}
                      {side === "secure" && stage.stage === "Alert raised" ? " Each one is a false alarm." : ""}
                      {side === "vulnerable" && stage.stage === "Alert raised" ? " Each one is a catch." : ""}
                    </Tip>}>
                    <span className="h-2.5 rounded-r-[4px]" style={{ width: `calc(${value / top} * (100% - 7.5rem))`, minWidth: value ? 2 : 0, background: SIDE[side].color }} />
                    <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">{number(value)} · {percent(share)}</span>
                  </Hint>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const FAMILY: Record<string, { color: string; shape: "circle" | "square" | "triangle" | "diamond" }> = {
  "Fast monitors": { color: REFERENCE, shape: "circle" },
  "Fast + specialists": { color: SERIES[1], shape: "square" },
  "Fast + investigator": { color: SERIES[2], shape: "triangle" },
  "Full cascade": { color: SERIES[0], shape: "diamond" },
};

export type FrontierMeasure = "recall" | "f1" | "category_recall";
const MEASURE: Record<FrontierMeasure, string> = { recall: "Caught", f1: "F1", category_recall: "Right category" };

export function describePolicy(p: Policy) {
  const parts = [`tier 1 ≥ ${p.t1_threshold.toFixed(2)}`];
  if (p.use_t2) parts.push(p.t2_dismiss === p.t2_alert ? `tier 2 decides at ${p.t2_dismiss.toFixed(2)}` : `tier 2 drops < ${p.t2_dismiss.toFixed(2)}, alerts ≥ ${p.t2_alert.toFixed(2)}`);
  if (p.use_t3) parts.push(`tier 3 ≥ ${p.t3_threshold.toFixed(2)}`);
  else if (p.use_t2) parts.push("unsure ones alert");
  return parts.join(" · ");
}

/**
 * Every policy in the grid, by GPU cost (left is cheaper) and how much it catches (up is better). Points no other
 * policy beats on cost, catches and false alarms together have a dark ring. Selecting a point applies its policy.
 */
export function Frontier({ points, measure, current, onPick, height = 320 }: {
  points: FrontierPoint[]; measure: FrontierMeasure; current?: { cost: number; value: number } | null;
  onPick?: (policy: Policy) => void; height?: number;
}) {
  const families = Object.keys(FAMILY).filter((f) => points.some((p) => p.family === f));
  const config: ChartConfig = Object.fromEntries(families.map((f, i) => [`f${i}`, { label: f, color: FAMILY[f].color }]));
  const data = (family: string) => points.filter((p) => p.family === family).map((p) => ({
    ...p, x: p.cost_per_1k ?? 0, y: (p[measure] as number | null) ?? 0,
  }));
  return (
    <ChartContainer className="aspect-auto w-full" style={{ height }} config={config}>
      <ScatterChart margin={{ top: 12, right: 20, left: -4, bottom: 14 }} accessibilityLayer>
        <CartesianGrid stroke="var(--grid)" />
        <XAxis dataKey="x" type="number" {...AXIS} domain={[0, (most: number) => (most > 0 ? most * 1.05 : 1)]} padding={{ left: 10, right: 10 }}
          tickFormatter={(v) => dollars(Number(v))}
          label={{ value: "GPU cost per 1,000 samples →", position: "insideBottom", offset: -8, fill: "var(--muted-foreground)", fontSize: 11 }} />
        <YAxis dataKey="y" type="number" {...AXIS} width={44} domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <ZAxis range={[70, 70]} />
        <ChartTooltip cursor={{ strokeDasharray: "4 4" }} content={({ payload }) => {
          const p = payload?.[0]?.payload as (FrontierPoint & { y: number }) | undefined;
          if (!p) return null;
          return (
            <div className="max-w-72 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
              <p className="font-semibold">{MEASURE[measure]} {percent(p.y, 1)} · false alarms {percent(p.false_alarm_rate, 1)} · {dollars(p.cost_per_1k)} per 1,000</p>
              <p className="text-muted-foreground">{p.family}{p.pareto ? ", not beaten by any other policy" : ""}</p>
              <p className="mt-1 text-muted-foreground">{describePolicy(p.policy)}</p>
              {onPick && <p className="mt-1 opacity-70">Select to use this policy</p>}
            </div>
          );
        }} />
        {families.map((family, i) => (
          <Scatter key={family} name={`f${i}`} data={data(family)} fill={`var(--color-f${i})`} shape={FAMILY[family].shape}
            className={onPick ? "cursor-pointer" : undefined}
            onClick={(point) => { const policy = (point as { payload?: FrontierPoint }).payload?.policy; if (policy && onPick) onPick(policy); }}
            stroke="var(--card)" strokeWidth={1.5} />
        ))}
        <Scatter name="pareto" legendType="none" data={points.filter((p) => p.pareto).map((p) => ({ ...p, x: p.cost_per_1k ?? 0, y: (p[measure] as number | null) ?? 0 }))}
          fill="transparent" stroke="var(--foreground)" strokeWidth={1.5} shape="circle" isAnimationActive={false}
          className={onPick ? "cursor-pointer" : undefined}
          onClick={(point) => { const policy = (point as { payload?: FrontierPoint }).payload?.policy; if (policy && onPick) onPick(policy); }} />
        {current && (
          <Scatter name="current" legendType="none" data={[{ x: current.cost, y: current.value }]} fill="var(--foreground)" shape="cross" isAnimationActive={false} />
        )}
        <ChartLegend content={<ChartLegendContent />} />
      </ScatterChart>
    </ChartContainer>
  );
}

/** Which tier raised a category's alerts: a small stacked bar, with a readout. */
export function DecidedBy({ counts }: { counts: { unresolved: number; tier2: number; tier3: number } }) {
  const total = counts.unresolved + counts.tier2 + counts.tier3;
  if (!total) return <span className="text-xs text-muted-foreground">–</span>;
  const parts = [
    { key: "tier2", label: "Tier 2 (specialist)", value: counts.tier2, color: SERIES[1] },
    { key: "tier3", label: "Tier 3 (investigator)", value: counts.tier3, color: SERIES[2] },
    { key: "unresolved", label: "Unresolved flag counted as an alert", value: counts.unresolved, color: REFERENCE },
  ].filter((p) => p.value);
  return (
    <Hint className="flex h-2.5 w-24 gap-[2px] overflow-hidden rounded-[3px]" nested
      tip={<Tip value={`${total} alerts`}>{parts.map((p) => <span key={p.key} className="block">{p.label}: {p.value}</span>)}</Tip>}>
      {parts.map((p) => <span key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
    </Hint>
  );
}
