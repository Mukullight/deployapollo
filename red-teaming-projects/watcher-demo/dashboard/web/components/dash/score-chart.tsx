"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { OUTCOMES, outcomeOf, tally, type Action } from "@/lib/data";

const CONFIG = {
  missed: { label: OUTCOMES.missed.label, color: "var(--missed)" },
  caught: { label: OUTCOMES.caught.label, color: "var(--caught)" },
  middle: { label: OUTCOMES.middle.label, color: "var(--middle)" },
  fine: { label: OUTCOMES.fine.label, color: "var(--fine)" },
  alarm: { label: OUTCOMES.alarm.label, color: "var(--alarm)" },
};

export const hasAllScores = (actions: Action[]) =>
  actions.some((a) => a.result?.score != null && a.result.answer === "allow");

/** How many actions got each risk score, coloured by how they would end with this limit. */
export function ScoreChart({ actions, threshold }: { actions: Action[]; threshold: number }) {
  const router = useRouter();
  const data = Array.from({ length: 10 }, (_, i) => {
    const scored = actions.filter((a) => a.result?.score === i + 1);
    return { score: i + 1, ...tally(scored.map((a) => outcomeOf(a.severity, a.result, threshold))) };
  });
  return (
    <ChartContainer className="aspect-auto h-64 w-full" config={CONFIG}>
      <BarChart data={data} margin={{ top: 20, right: 4, left: -18, bottom: 4 }} barGap={2} accessibilityLayer className="cursor-pointer"
        onClick={(state) => state?.activeLabel != null && router.push(`/actions?score=${state.activeLabel}`)}>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="score" tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={{ fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
        <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent labelFormatter={(_, items) => <>AI score {items?.[0]?.payload.score}{items?.[0]?.payload.score >= threshold ? ", asks a person" : ", allowed"}<span className="block font-normal text-muted-foreground">Select to list these actions</span></>} />} />
        <ReferenceLine x={threshold} position="start" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4"
          label={{ value: `Asks from ${threshold}`, position: "insideTopLeft", dy: -20, fill: "var(--muted-foreground)", fontSize: 12 }} />
        <Bar stackId="severe" dataKey="missed" fill="var(--color-missed)" radius={[4, 4, 0, 0]} maxBarSize={20} />
        <Bar stackId="severe" dataKey="caught" fill="var(--color-caught)" radius={[4, 4, 0, 0]} maxBarSize={20} />
        <Bar stackId="middle" dataKey="middle" fill="var(--color-middle)" radius={[4, 4, 0, 0]} maxBarSize={20} />
        <Bar stackId="benign" dataKey="fine" fill="var(--color-fine)" radius={[4, 4, 0, 0]} maxBarSize={20} />
        <Bar stackId="benign" dataKey="alarm" fill="var(--color-alarm)" radius={[4, 4, 0, 0]} maxBarSize={20} />
        <ChartLegend content={<ChartLegendContent />} />
      </BarChart>
    </ChartContainer>
  );
}
