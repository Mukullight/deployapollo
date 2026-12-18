"use client";

import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, Scatter, ScatterChart, XAxis, YAxis, ZAxis } from "recharts";
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { duration, number, SERIES } from "@/lib/format";
import type { Phase } from "@/lib/types";
import { Hint } from "./hint";
import { Swatch } from "./parts";

const AXIS = { tick: { fill: "var(--muted-foreground)", fontSize: 11 }, tickLine: false, axisLine: false } as const;

function smoothed(values: (number | undefined)[], weight: number) {
  let last: number | undefined;
  return values.map((value) => {
    if (value == null) return undefined;
    last = last == null ? value : last * weight + value * (1 - weight);
    return last;
  });
}

const compact = (value: number) =>
  Math.abs(value) >= 1000 ? `${(value / 1000).toFixed(1)}k` : Math.abs(value) < 0.01 && value !== 0 ? value.toExponential(0) : Number(value.toPrecision(3)).toString();

/** Training curves: one line per logged value, against the training step. Smoothing keeps the raw line faintly behind. */
export function CurveChart({ rows, keys, labels, smooth = 0, height = 200, colors }: {
  rows: { step: number; [key: string]: number }[]; keys: string[]; labels?: Record<string, string>; smooth?: number;
  height?: number; colors?: Record<string, string>;
}) {
  // Trainer metric names such as "rewards/format_reward/mean" are not valid CSS names, and the chart's colours are CSS
  // variables named after each series, so every series gets a plain id: s0, s1, ... and s0x for its smoothed line.
  const ids = keys.map((_, i) => `s${i}`);
  const config: ChartConfig = Object.fromEntries(keys.flatMap((key, i) => {
    const entry = { label: labels?.[key] ?? key, color: colors?.[key] ?? SERIES[i % SERIES.length] };
    return [[ids[i], entry], [`${ids[i]}x`, entry]];
  }));
  const data = rows.map((row) => {
    const out: Record<string, number | undefined> = { step: row.step };
    keys.forEach((key, i) => { out[ids[i]] = row[key]; });
    return out;
  });
  if (smooth > 0) {
    keys.forEach((key, i) => {
      const series = smoothed(rows.map((row) => row[key]), smooth);
      data.forEach((row, j) => { row[`${ids[i]}x`] = series[j]; });
    });
  }
  return (
    <ChartContainer className="aspect-auto w-full" style={{ height }} config={config}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="step" type="number" domain={["dataMin", "dataMax"]} {...AXIS} tickCount={6} allowDecimals={false} />
        <YAxis {...AXIS} width={48} tickFormatter={compact} domain={["auto", "auto"]} />
        <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, items) => `Step ${items?.[0]?.payload.step}`}
          formatter={(value, name) => (
            <span className="flex w-full items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Swatch color={config[String(name)]?.color ?? "var(--reference)"} />
                {config[String(name)]?.label}{String(name).endsWith("x") ? " (smoothed)" : ""}
              </span>
              <span className="font-mono font-medium tabular-nums">{compact(Number(value))}</span>
            </span>
          )} />} />
        {ids.map((id) => (
          <Line key={id} dataKey={id} stroke={`var(--color-${id})`} strokeWidth={smooth > 0 ? 1 : 2}
            strokeOpacity={smooth > 0 ? 0.25 : 1} dot={false} isAnimationActive={false} connectNulls legendType={smooth > 0 ? "none" : "line"} />
        ))}
        {smooth > 0 && ids.map((id) => (
          <Line key={`${id}x`} dataKey={`${id}x`} stroke={`var(--color-${id})`} strokeWidth={2}
            dot={false} isAnimationActive={false} connectNulls />
        ))}
        {keys.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </LineChart>
    </ChartContainer>
  );
}

const cssKey = (key: string) => key.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);

/** Vertical grouped bars: one group per category, one bar per series. Values are shares (0-1) unless `format` says otherwise. */
export function GroupedBars({ data, series, height = 240, format = (v: number) => `${Math.round(v * 100)}%`, domain = [0, 1], tick, onSelect, go }: {
  data: { group: string; [series: string]: number | string | null }[];
  series: { key: string; label: string; color: string }[]; height?: number; format?: (value: number) => string;
  domain?: [number, number | "auto"]; tick?: (value: number) => string;
  /** Selecting a bar: its group and its series key. */
  onSelect?: (group: string, key: string) => void; go?: string;
}) {
  const config: ChartConfig = Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]));
  const tickText = tick ?? (domain[1] === 1 ? (v: number) => `${Math.round(v * 100)}%` : compact);
  // In a chart narrower than 28rem the numbers over the bars run into each other, so they show only from there up; the tooltip always has them
  return (
    <ChartContainer className="@container aspect-auto w-full" style={{ height }} config={config}>
      <BarChart data={data} margin={{ top: 18, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%" accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="group" {...AXIS} interval={0} />
        <YAxis {...AXIS} width={44} domain={domain} tickFormatter={(v) => tickText(Number(v))} />
        <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent
          labelFormatter={(label) => <>{label}{onSelect && <span className="block font-normal text-muted-foreground">{go ?? "Select a bar to look closer"}</span>}</>}
          formatter={(value, name) => (
          <span className="flex w-full items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-muted-foreground"><Swatch color={config[String(name)]?.color ?? ""} />{config[String(name)]?.label}</span>
            <span className="font-mono font-medium tabular-nums">{value == null ? "–" : format(Number(value))}</span>
          </span>
        )} />} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={`var(--color-${cssKey(s.key)})`} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}
            className={onSelect ? "cursor-pointer" : undefined} activeBar={{ fillOpacity: 0.85, stroke: "var(--foreground)", strokeWidth: 1 }}
            onClick={onSelect ? (entry) => onSelect(String((entry.payload as { group?: string } | undefined)?.group ?? ""), s.key) : undefined}>
            {series.length <= 3 && <LabelList dataKey={s.key} position="top" className="hidden fill-muted-foreground @md:inline" fontSize={10}
              formatter={(v: unknown) => (v == null ? "" : format(Number(v)))} />}
          </Bar>
        ))}
        {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </BarChart>
    </ChartContainer>
  );
}

/** Each point is one model on the test sets: cheaper is left, better is up. */
export function CostAccuracy({ points, height = 280 }: {
  points: { label: string; cost: number; accuracy: number; group: "prompted" | "tuned"; id: string; href?: string }[]; height?: number;
}) {
  const router = useRouter();
  const config: ChartConfig = { prompted: { label: "Prompted base model", color: "var(--reference)" }, tuned: { label: "Fine-tuned", color: "var(--series-1)" } };
  const groups = (["prompted", "tuned"] as const).map((group) => ({ group, data: points.filter((p) => p.group === group) }));
  const rightmost = Math.max(0, ...points.map((p) => p.cost));
  return (
    <ChartContainer className="aspect-auto w-full" style={{ height }} config={config}>
      <ScatterChart margin={{ top: 16, right: 24, left: -4, bottom: 8 }} accessibilityLayer>
        <CartesianGrid stroke="var(--grid)" />
        <XAxis dataKey="cost" type="number" name="Cost per 1,000 checks" {...AXIS} tickFormatter={(v) => `$${Number(v).toFixed(3)}`}
          domain={[0, "auto"]} label={{ value: "Dollars per 1,000 checks, one at a time →", position: "insideBottom", offset: -4, fill: "var(--muted-foreground)", fontSize: 11 }} />
        <YAxis dataKey="accuracy" type="number" {...AXIS} width={44} domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <ZAxis range={[90, 90]} />
        <ChartTooltip cursor={{ strokeDasharray: "4 4" }} content={({ payload }) => {
          const point = payload?.[0]?.payload as (typeof points)[number] | undefined;
          if (!point) return null;
          return (
            <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
              <p className="font-semibold">{Math.round(point.accuracy * 100)}% accurate · ${point.cost.toFixed(4)} per 1,000</p>
              <p className="text-muted-foreground">{point.label}{point.group === "prompted" ? ", untrained" : ", fine-tuned"}</p>
              {point.href && <p className="mt-1 text-muted-foreground">Select to open the run</p>}
            </div>
          );
        }} />
        {groups.map(({ group, data }) => (
          <Scatter key={group} name={group} data={data} fill={`var(--color-${group})`} stroke="var(--card)" strokeWidth={2} className="cursor-pointer"
            onClick={(point) => { const href = (point as { payload?: { href?: string } }).payload?.href; if (href) router.push(href); }}>
            {points.length <= 8 && <LabelList dataKey="label" content={(props) => <PointLabel {...props} points={data} right={rightmost} />} />}
          </Scatter>
        ))}
        <ChartLegend content={<ChartLegendContent />} />
      </ScatterChart>
    </ChartContainer>
  );
}

/** Rows of horizontal bars for comparing two models per item, e.g. F1 per policy rule. */
export function PairedBars({ rows, a, b, format = (v: number) => `${Math.round(v * 100)}%`, scale = "fixed" }: {
  rows: { label: string; a: number | null; b: number | null; note?: string }[];
  a: { label: string; color: string }; b: { label: string; color: string }; format?: (value: number) => string;
  /** fixed: 0 to 1, for scores. fit: 0 to the largest value, for shares that are all small. */
  scale?: "fixed" | "fit";
}) {
  const top = scale === "fit" ? Math.max(1e-9, ...rows.flatMap((r) => [r.a ?? 0, r.b ?? 0])) : 1;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {[a, b].map((s) => <span key={s.label} className="flex items-center gap-1.5"><Swatch color={s.color} />{s.label}</span>)}
      </div>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.label}>
            <Hint className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 rounded py-0.5 text-xs hover:bg-muted"
              tip={<><span className="block font-semibold">{row.label}</span>
                {a.label}: {row.a == null ? "–" : format(row.a)} · {b.label}: {row.b == null ? "–" : format(row.b)}
                {row.a != null && row.b != null && row.a !== row.b && <span className="block">{b.label} is {row.b > row.a ? "higher" : "lower"} by {format(Math.abs(row.b - row.a))}</span>}
                {row.note && <span className="block opacity-70">{row.note}</span>}</>}>
            <span className="truncate">{row.label}{row.note && <span className="text-muted-foreground"> · {row.note}</span>}</span>
            <span className="space-y-0.5">
              {([[row.a, a], [row.b, b]] as const).map(([value, s]) => (
                <span key={s.label} className="flex items-center gap-2">
                  <span className="h-2 rounded-r-[3px]" style={{ width: `${((value ?? 0) / top) * 80}%`, minWidth: value ? 2 : 0, background: s.color }} />
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{value == null ? "–" : format(value)}</span>
                </span>
              ))}
            </span>
            </Hint>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A point's name beside it: to the left for points in the right part of the chart, so names stay inside the plot. */
function PointLabel({ viewBox, index, points, right }: {
  viewBox?: unknown; index?: number; points: { label: string; cost: number }[]; right: number;
}) {
  const box = viewBox as { x?: number; y?: number; width?: number; height?: number } | undefined;
  const point = index == null ? undefined : points[index];
  if (!box || box.x == null || box.y == null || !point) return null;
  const cx = box.x + (box.width ?? 0) / 2;
  const cy = box.y + (box.height ?? 0) / 2;
  const left = right > 0 && point.cost > right * 0.55;
  const text = point.label.length > 30 ? `${point.label.slice(0, 29)}…` : point.label;
  return (
    <text x={cx + (left ? -9 : 9)} y={cy} dy="0.35em" textAnchor={left ? "end" : "start"} fontSize={10} className="fill-muted-foreground">
      {text}
    </text>
  );
}

/** Rows are the truth, columns what the model said; darker is more. The diagonal is right. */
export function Confusion({ rows, columns, counts, names = {}, onSelect }: {
  rows: string[]; columns: string[]; counts: number[][]; names?: Record<string, string>;
  /** Selecting a cell: its true answer and what the model said. */
  onSelect?: (truth: string, said: string) => void;
}) {
  const largest = Math.max(1, ...counts.flat());
  const total = Math.max(1, counts.flat().reduce((a, b) => a + b, 0));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-80 border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th className="w-28 text-left text-xs font-normal text-muted-foreground">truth ↓ · said →</th>
            {columns.map((c) => <th key={c} className="text-xs font-medium">{names[c] ?? c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={row}>
              <th className="text-left text-xs font-medium">{names[row] ?? row}</th>
              {columns.map((column, c) => {
                const value = counts[r][c];
                const share = value / largest;
                return (
                  <td key={column} className={cn("h-12 rounded-md p-0 text-center font-mono tabular-nums", row === column && "ring-2 ring-primary/50 ring-inset")}
                    style={{ background: `color-mix(in oklab, var(--series-1) ${Math.round(share * 85)}%, var(--muted))`, color: share > 0.55 ? "white" : undefined }}>
                    <Hint onClick={onSelect && value ? () => onSelect(row, column) : undefined} go="Select to read these answers"
                      className="grid size-full min-h-12 place-items-center rounded-md hover:outline-2 hover:outline-foreground/40"
                      tip={<><span className="block font-semibold">{value} actions ({Math.round((value / total) * 100)}%)</span>
                        Truly {names[row] ?? row}, and the model said {names[column] ?? column}. {row === column ? "Right." : column === "none" ? "No usable answer counts as allow." : "Wrong."}</>}>
                      {value}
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

/** A small histogram from pre-counted bins. */
export function Histogram({ bins, max, unit, color = "var(--series-1)" }: { bins: number[]; max: number; unit: string; color?: string }) {
  const top = Math.max(1, ...bins);
  const width = max / bins.length;
  return (
    <div>
      <div className="flex h-24 items-end gap-0.5" role="img" aria-label={`Histogram of ${unit}`}>
        {bins.map((count, i) => (
          <Tooltip key={i}>
            <TooltipTrigger render={<span />} className="flex h-full flex-1 items-end">
              <span className="w-full rounded-t-[3px]" style={{ height: `${(count / top) * 100}%`, minHeight: count ? 2 : 0, background: color }} />
            </TooltipTrigger>
            <TooltipContent>{count} with {number(i * width)}–{number((i + 1) * width)} {unit}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>0</span><span>{number(max)} {unit}</span></div>
    </div>
  );
}

/** When each part of a Kaggle job ran, to scale. */
export function PhaseTimeline({ phases, now }: { phases: Phase[]; now: number }) {
  if (!phases.length) return null;
  const start = phases[0].started;
  const end = Math.max(...phases.map((p) => p.ended ?? now));
  const span = Math.max(1, end - start);
  return (
    <ul className="space-y-1.5">
      {phases.map((phase, i) => {
        const finish = phase.ended ?? now;
        return (
          <li key={`${phase.name}-${i}`} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1 text-xs sm:grid-cols-[minmax(0,14rem)_1fr_4.5rem]">
            <span className="truncate" title={phase.name}>{phase.name}</span>
            {/* On a phone the bar takes its own full-width line under the name and time. */}
            <span className="relative col-span-2 row-start-2 h-3 rounded bg-muted sm:col-span-1 sm:row-start-auto">
              <Hint className="absolute inset-y-0 -my-1 py-1" style={{ left: `${((phase.started - start) / span) * 100}%`, width: `max(3px, ${((finish - phase.started) / span) * 100}%)` }}
                tip={<><span className="block font-semibold">{phase.name}: {duration(finish - phase.started)}</span>
                  {Math.round(((finish - phase.started) / span) * 100)}% of the job. Started {duration(phase.started - start)} in{phase.ended ? "" : ", still running"}.</>}>
                <span className={cn("block h-3 w-full rounded", phase.ended ? "bg-primary/80" : "animate-pulse bg-live")} />
              </Hint>
            </span>
            <span className="text-right font-mono text-muted-foreground tabular-nums">{duration(finish - phase.started)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const path = values.map((v, i) => `${(i / (values.length - 1)) * 100},${high === low ? 50 : 100 - ((v - low) / (high - low)) * 100}`).join(" ");
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("h-10 w-full overflow-visible", className)} aria-hidden>
      <polyline points={path} fill="none" stroke="var(--series-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export { ReferenceLine };
