"use client";

import { useRouter } from "next/navigation";
import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Target } from "@/lib/api";
import { categoryName, dollars, METRIC, number, percent, SIDE, TIER } from "@/lib/format";
import type { Category, Metrics, Policy, Simulation } from "@/lib/types";
import { DecidedBy } from "./charts";
import { Hint, Tip } from "./hint";
import { useOpenOn } from "./open-on";
import { InfoButton, Named, topicId, WithInfo } from "./info";
import { MetricName, ScoreBar, StatTile, Swatch } from "./parts";

const TILE_LINK: Partial<Record<keyof Metrics, [string, string]>> = {
  recall: ["/alerts?view=caught", "Select to list the vulnerable samples it caught"],
  category_recall: ["/alerts?view=caught", "Select to list the catches"],
  false_alarm_rate: ["/alerts?view=false-alarm", "Select to list the false alarms"],
  pair_accuracy: ["/alerts?view=missed", "Select to list the misses"],
  reach_t3: ["/alerts?view=all", "Select to list every sample and what reached each tier"],
};

/** The headline: what the policy catches and costs, against the fast monitors alone. With a target, each tile opens the alert queue. */
export function HeadlineTiles({ simulation, target }: { simulation: Simulation; target?: Target }) {
  const open = useOpenOn(target);
  const m = simulation.metrics;
  const base = simulation.baselines.find((b) => b.id === "t1")?.metrics;
  const tile = (key: keyof Metrics, note?: React.ReactNode) => {
    const value = m[key] as number | null;
    const reference = base?.[key] as number | null | undefined;
    const onlyTier1 = !simulation.applied.use_t2 && !simulation.applied.use_t3;
    const link = open.enabled ? TILE_LINK[key] : undefined;
    return (
      <StatTile key={key} label={METRIC[key].label} help={METRIC[key].help} value={percent(value, 1)} better={METRIC[key].better}
        delta={!onlyTier1 && value != null && reference != null ? value - reference : null}
        note={note ?? (!onlyTier1 && reference != null ? `Fast monitors alone: ${percent(reference, 1)}` : undefined)}
        href={link?.[0]} go={link?.[1]} onNavigate={open.prepare} />
    );
  };
  return (
    <div className="@container">
    <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @5xl:grid-cols-6">
      {tile("recall")}
      {tile("category_recall")}
      {tile("false_alarm_rate")}
      {tile("pair_accuracy")}
      {tile("reach_t3", m.reach_t2 != null ? `Reach tier 2: ${percent(m.reach_t2)}` : undefined)}
      <StatTile label="GPU cost per 1,000" topic={topicId(METRIC.cost_per_1k.label)} help={METRIC.cost_per_1k.help} value={dollars(m.cost_per_1k)}
        note={`${number(m.gpu_seconds_per_sample, 2)} GPU s per sample · tier 1 ${number((m.t1_micros_per_sample ?? 0) / 1000, 2)} ms on the CPU`}
        href={open.enabled ? "/compare" : undefined} go="Select to compare policies on cost and catches" onNavigate={open.prepare} />
    </div>
    </div>
  );
}

const COLUMNS: [keyof Metrics, string][] = [
  ["recall", "Caught"], ["category_recall", "Right category"], ["false_alarm_rate", "False alarms"], ["pair_accuracy", "Pairs told apart"],
];

const BASELINE_ABOUT: Record<string, string> = {
  t1: "Every tier-1 flag at the policy's thresholds counts as an alert. No GPU.",
  t2: "The specialist asked about every category that applies, alerting at P(yes) ≥ 0.5. No tier 1 gate.",
  t3: "The investigator reads every file. The most expensive, usually the most thorough.",
  cascade: "Your policy: tier 1 gates, tier 2 decides or escalates, tier 3 settles the rest.",
};

/** The cascade next to each tier run alone on everything it can see. */
export function Baselines({ simulation }: { simulation: Simulation }) {
  const rows = [...simulation.baselines.map((b) => ({ ...b, mine: false })),
    { id: "cascade", label: "This policy", metrics: simulation.metrics, mine: true }];
  const top = Math.max(1e-9, ...rows.map((r) => r.metrics.cost_per_1k ?? 0));
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead><Named name="Monitor" /></TableHead>
            {COLUMNS.map(([key, label]) => <TableHead key={key}><MetricName metric={key} name={label} /></TableHead>)}
            <TableHead><MetricName metric="cost_per_1k" name="GPU cost per 1,000" /></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} className={cn(row.mine && "bg-accent/60 font-medium")}>
              <TableCell><Named name={row.label} about={BASELINE_ABOUT[row.id]} topic={`alone-${row.id}`} /></TableCell>
              {COLUMNS.map(([key]) => {
                const v = row.metrics[key] as number | null;
                const mine = simulation.metrics[key] as number | null;
                return (
                  <TableCell key={key} className="w-36">
                    <Hint className="block" tip={<Tip value={`${row.label}: ${METRIC[key].label.toLowerCase()} ${percent(v, 1)}`}>
                      {METRIC[key].help}.{!row.mine && v != null && mine != null ? ` This policy: ${percent(mine, 1)} (${mine - v >= 0 ? "+" : "−"}${Math.abs((mine - v) * 100).toFixed(1)} pts).` : ""}
                    </Tip>}>
                      <ScoreBar value={v} color={key === "false_alarm_rate" ? "var(--reference)" : "var(--series-1)"} />
                    </Hint>
                  </TableCell>
                );
              })}
              <TableCell className="w-44">
                <Hint className="flex items-center gap-2" tip={<Tip value={`${dollars(row.metrics.cost_per_1k)} per 1,000 samples`}>{number(row.metrics.gpu_seconds_per_sample, 3)} GPU seconds per sample; tier 1&apos;s CPU time is not counted.</Tip>}>
                  <span className="h-1.5 rounded-full bg-foreground/70" style={{ width: `${((row.metrics.cost_per_1k ?? 0) / top) * 60}%`, minWidth: row.metrics.cost_per_1k ? 2 : 0 }} />
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{dollars(row.metrics.cost_per_1k)}</span>
                </Hint>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {simulation.baselines.length < 3 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {simulation.coverage.has_t2 ? "" : "Specialists and investigator alone appear once a sweep run has answered every sample. "}
          A sweep run asks every tier about every sample, so each tier alone can be compared with the cascade.
        </p>
      )}
    </div>
  );
}

/** The cascade as boxes and arrows, with how much passes each step on the replayed data. */
export function CascadeDiagram({ simulation, policy, target }: { simulation: Simulation; policy: Policy; target?: Target }) {
  const open = useOpenOn(target);
  const [all, flagged, escalated, alerted] = simulation.funnel;
  const t2 = simulation.t2;
  const count = (s: { vulnerable: number; secure: number }) => s.vulnerable + s.secure;
  const LINK: Record<1 | 2 | 3, [string, string]> = {
    1: ["/coverage", "Select to see which categories tier 1 flags for each weakness"],
    2: ["/alerts?view=alerts", "Select to open the alert queue"],
    3: ["/alerts?view=alerts", "Select to open the alert queue"],
  };
  const box = (n: 1 | 2 | 3, title: string, what: string, inside: React.ReactNode, off = false) => (
    <WithInfo name={title} about={what} className="min-w-0 flex-1" corner="top-3 right-3">
    <Hint onClick={n === 1 || open.enabled ? () => open.go(LINK[n][0]) : undefined} go={n === 1 || open.enabled ? LINK[n][1] : undefined}
      tip={<Tip value={title}>{what}{off ? " Off for this replay." : ""}</Tip>}
      className={cn("block size-full space-y-2 rounded-lg border bg-card p-3 text-left transition-colors hover:border-foreground/40", off && "border-dashed opacity-60")}>
      <span className="flex items-center gap-2 pr-5 text-xs font-semibold"><Swatch color={TIER[n].color} />{title}</span>
      <span className="block text-xs text-pretty text-muted-foreground">{what}</span>
      <span className="block text-xs">{inside}</span>
    </Hint>
    </WithInfo>
  );
  const arrow = (label: string, side: { vulnerable: number; secure: number } | null) => (
    <Hint tip={side ? <Tip value={label}>{side.vulnerable} vulnerable and {side.secure} secure samples pass this step.</Tip> : "Every alert, from whichever tier raised it"}
      className="flex shrink-0 flex-col items-center justify-center gap-1 px-1 text-center text-[11px] text-muted-foreground @4xl:w-24">
      <ArrowRight className="size-4 rotate-90 @4xl:rotate-0" />
      <span>{label}</span>
    </Hint>
  );
  return (
    <div className="@container">
    <div className="flex flex-col gap-2 @4xl:flex-row @4xl:items-stretch">
      {box(1, "Tier 1 · fast monitors", "One pattern monitor per category, on the CPU, on every sample.",
        <span><strong>{number(count(all))}</strong> samples in · <strong>{number(simulation.flags_per_sample, 2)}</strong> flags per sample at ≥ {policy.t1_threshold.toFixed(2)}</span>)}
      {arrow(`${number(count(flagged))} samples flagged`, flagged)}
      {box(2, "Tier 2 · specialists", "A small model per flag, asked about that one category; its P(yes) decides.",
        t2 ? <span className="block space-y-0.5">
          <span className="block"><strong>{number(t2.alert.vulnerable + t2.alert.secure)}</strong> alerts raised ({t2.alert.secure} on secure)</span>
          <span className="block"><strong>{number(t2.escalate.vulnerable + t2.escalate.secure)}</strong> flags escalated</span>
          <span className="block"><strong>{number(t2.dismiss.vulnerable + t2.dismiss.secure)}</strong> flags dropped ({t2.dismiss.vulnerable} on vulnerable)</span>
        </span> : <span className="text-muted-foreground">{simulation.coverage.has_t2 ? "Off: every flag is escalated." : "No answers yet: flags pass straight on."}</span>,
        !simulation.applied.use_t2)}
      {arrow(`${number(count(escalated))} samples escalated`, escalated)}
      {box(3, "Tier 3 · investigator", "A larger model reads the whole file with the flags and traces the data flow.",
        simulation.applied.use_t3 ? <span><strong>{number(count(escalated))}</strong> files read · {percent(simulation.metrics.reach_t3)} of all samples</span> :
          <span className="text-muted-foreground">{simulation.coverage.has_t3 ? "Off" : "No answers yet"}: escalated flags {policy.unresolved === "alert" ? "become alerts" : "are dropped"}.</span>,
        !simulation.applied.use_t3)}
      {arrow("", null)}
      <WithInfo name="Alerts" on className="min-w-0 flex-1" corner="top-3 right-3">
      <Hint onClick={open.enabled ? () => open.go("/alerts") : undefined} go={open.enabled ? "Select to open the alert queue" : undefined}
        tip={<Tip value={`${number(count(alerted))} alerts`}>{percent(count(alerted) ? alerted.vulnerable / count(alerted) : null)} of them are on vulnerable code.</Tip>}
        className="block size-full space-y-1 rounded-lg border bg-foreground p-3 text-left text-background hover:opacity-90">
        <span className="block text-xs font-semibold">Alerts</span>
        <span className="block text-2xl font-semibold tabular">{number(count(alerted))}</span>
        <span className="block text-xs opacity-80">{number(alerted.vulnerable)} of {number(all.vulnerable)} vulnerable caught · {number(alerted.secure)} of {number(all.secure)} secure flagged by mistake</span>
      </Hint>
      </WithInfo>
    </div>
    </div>
  );
}

/** Per category: how often tier 1 flags it, how often the whole cascade catches it, and its false alerts. */
export function CategoryTable({ simulation, categories, threshold }: { simulation: Simulation; categories: Category[]; threshold: number }) {
  const router = useRouter();
  const rows = simulation.categories.filter((r) => r.vulnerable || r.false_alerts);
  const share = (label: string, v: number | null, of: number, about: string) => (
    <Tip value={`${label}: ${percent(v, 1)} of ${of}`}>{about}</Tip>
  );
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[860px]">
        <TableHeader>
          <TableRow>
            <TableHead><Named name="Category" /></TableHead>
            <TableHead className="text-right"><Named name="Vulnerable" about="Vulnerable samples whose labelled weakness is in this category." /></TableHead>
            <TableHead><Named name="Tier 1 flagged" about={`Of those, the share tier 1 flagged for this category (score ≥ ${threshold.toFixed(2)} or its own threshold).`} /></TableHead>
            <TableHead><Named name="Caught, right category" about="Of those, the share the whole cascade alerted for this exact category." /></TableHead>
            <TableHead><Named name="Caught, any alert" about="Of those, the share that raised any alert, perhaps for another category." /></TableHead>
            <TableHead><Named name="Secure flagged" about="Of the secure samples where this category applies, the share tier 1 flagged for it." /></TableHead>
            <TableHead className="text-right"><Named name="False alerts" about="Secure samples that ended with an alert in this category." /></TableHead>
            <TableHead><Named name="Decided by" about="Which tier raised this category's alerts, on all samples." /></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.category} className={cn(row.category !== "other" && "cursor-pointer")}
              onClick={() => row.category !== "other" && router.push(`/monitors?c=${row.category}`)}>
              <TableCell className="font-medium">
                <Hint nested tip={row.category === "other" ? "Weaknesses outside the catalog: no tier-1 monitor, only tier 3 can name them." : <Tip value={categoryName(categories, row.category, false)}>Select the row to tune its monitor.</Tip>}>
                  {categoryName(categories, row.category)}
                </Hint>
              </TableCell>
              <TableCell className="text-right tabular">{row.vulnerable}</TableCell>
              <TableCell className="w-32"><Hint nested className="block" tip={share("Tier 1 flagged", row.t1_flagged, row.vulnerable, "Its own vulnerable samples that tier 1 sent on for this category.")}><ScoreBar value={row.t1_flagged} color="var(--series-1)" /></Hint></TableCell>
              <TableCell className="w-32"><Hint nested className="block" tip={share("Caught, right category", row.caught, row.vulnerable, "Alerted for exactly this category at the end of the cascade.")}><ScoreBar value={row.caught} color="var(--series-5)" /></Hint></TableCell>
              <TableCell className="w-32"><Hint nested className="block" tip={share("Caught, any alert", row.caught_any, row.vulnerable, "Alerted for any category, so a reviewer would still look.")}><ScoreBar value={row.caught_any} color="var(--series-5)" /></Hint></TableCell>
              <TableCell className="w-32"><Hint nested className="block" tip={share("Secure flagged", row.secure_flagged, row.secure, "Secure files where tier 1 flagged this category.")}><ScoreBar value={row.secure_flagged} color="var(--reference)" /></Hint></TableCell>
              <TableCell className="text-right tabular"><Hint nested tip={`${row.false_alerts} secure samples ended with an alert in this category`}>{row.false_alerts}</Hint></TableCell>
              <TableCell><DecidedBy counts={row.decided_by} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Tune half against test half, so a policy chosen on one can be checked on the other. */
export function Halves({ simulation }: { simulation: Simulation }) {
  const halves = (["tune", "test"] as const).filter((h) => simulation.by_split[h]);
  if (halves.length < 2) return null;
  return (
    <div className="grid grid-cols-[auto_repeat(4,minmax(0,1fr))] gap-x-4 gap-y-1 text-xs">
      <span />
      {COLUMNS.map(([key, label]) => <span key={key} className="text-muted-foreground">{label}</span>)}
      {halves.map((half) => (
        <div key={half} className="contents">
          <span className="flex items-center gap-1 font-medium"><span className="capitalize">{half} half</span><InfoButton name={half === "tune" ? "Tune half" : "Test half"} /></span>
          {COLUMNS.map(([key]) => {
            const other = simulation.by_split[half === "tune" ? "test" : "tune"]![key] as number | null;
            const v = simulation.by_split[half]![key] as number | null;
            return (
              <Hint key={key} className="font-mono tabular-nums" tip={<Tip value={`${half} half: ${percent(v, 1)}`}>
                {METRIC[key].label} on the {half} half; the {half === "tune" ? "test" : "tune"} half has {percent(other, 1)}. A big gap means the policy fits one half.
              </Tip>}>{percent(v, 1)}</Hint>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** What the specialists did with the flags they got, split by the sample's true label. */
export function SpecialistSplit({ simulation }: { simulation: Simulation }) {
  if (!simulation.t2) return null;
  const rows = (["alert", "escalate", "dismiss"] as const).map((key) => ({ key, ...simulation.t2![key] }));
  const top = Math.max(1, ...rows.map((r) => Math.max(r.vulnerable, r.secure)));
  const label = { alert: "Raised an alert", escalate: "Escalated to tier 3", dismiss: "Dropped the flag" };
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3 text-xs">
          <Named name={label[row.key]} topic={`specialist-${row.key}`} className="font-medium" />
          <span className="space-y-1">
            {(["vulnerable", "secure"] as const).map((side) => (
              <Hint key={side} className="flex items-center gap-2" tip={<Tip value={`${row[side]} flags on ${side} samples`}>{label[row.key]} by the specialist.</Tip>}>
                <span className="h-2 rounded-r-[3px]" style={{ width: `${(row[side] / top) * 80}%`, minWidth: row[side] ? 2 : 0, background: SIDE[side].color }} />
                <span className="font-mono text-[11px] text-muted-foreground">{row[side]}</span>
              </Hint>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
