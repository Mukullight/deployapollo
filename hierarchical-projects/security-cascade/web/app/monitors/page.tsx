"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { cn } from "cn";
import { ArrowDownUp, BookOpen, Database, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download } from "@/components/cascade/download";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, Named, WithInfo } from "@/components/cascade/info";
import { Empty, ScoreBar, Section, StatTile, Swatch } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { type Scope, SCOPE_KEY, ScopePicker } from "@/components/cascade/target";
import { useCatalog, useCurves, useSignals } from "@/lib/api";
import { categoryName, percent, REFERENCE, SERIES } from "@/lib/format";
import { useStored } from "@/lib/store";
import type { Catalog, CategoryCurve, Curves, Policy, SignalStat } from "@/lib/types";

export default function MonitorsPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><Monitors /></Suspense>;
}

/** The share at a threshold, read from a curve sampled every 0.05. */
function at(curve: (number | null)[], thresholds: number[], t: number) {
  const i = thresholds.findIndex((x) => x >= t - 1e-9);
  return i < 0 ? 0 : curve[i];
}

function Monitors() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: catalog, error } = useCatalog();
  const [storedScope, setScope] = useStored<Scope>(SCOPE_KEY);
  const [stored, setPolicy] = useStored<Policy>(POLICY_KEY);
  const scope: Scope = storedScope ?? { sources: catalog?.sources.map((s) => s.id) ?? [], split: "tune" };
  const { data: curves, error: curveError } = useCurves(scope.sources, scope.split);
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const chosen = params.get("c") ?? catalog?.categories[0]?.id ?? null;

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy || !chosen) return <Skeleton className="h-[40rem]" />;
  const pick = (id: string) => router.replace(`/monitors?c=${id}`, { scroll: false });
  const setOverride = (category: string, value: number | null) => {
    const overrides = { ...policy.t1_overrides };
    if (value == null) delete overrides[category];
    else overrides[category] = Math.round(value * 100) / 100;
    setPolicy({ ...policy, t1_overrides: overrides });
  };
  const overrides = Object.entries(policy.t1_overrides);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="Tune each fast monitor" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            One threshold rarely suits sixteen monitors. Here each one shows how many of its own weaknesses it flags, and how many fixes and unrelated secure files it
            flags by mistake, at every score. Select a point on the curve to give that category its own threshold; the cascade designer, inspector and alert queue use it at once.
          </p>
        </div>
        <ScopePicker scope={scope} onChange={setScope} sources={catalog.sources.map((s) => s.id)} />
      </div>

      {overrides.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
          <span className="font-medium">Your own thresholds:</span>
          {overrides.map(([c, t]) => (
            <span key={c} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pr-1 pl-2.5">
              <Hint onClick={() => pick(c)} tip={`${categoryName(catalog.categories, c, false)} flags at ${t.toFixed(2)} instead of the global ${policy.t1_threshold.toFixed(2)}.`} go="Select to tune it">
                {categoryName(catalog.categories, c)} {t.toFixed(2)}
              </Hint>
              <Hint onClick={() => setOverride(c, null)} tip={`Go back to the global threshold ${policy.t1_threshold.toFixed(2)}`} go="Select to remove"
                className="grid size-4 place-items-center rounded-full hover:bg-foreground hover:text-background" label={`Remove the ${c} threshold`}>
                <X className="size-3" />
              </Hint>
            </span>
          ))}
          <WithInfo inline name="Clear all" topic="clear-own-thresholds"><Button size="xs" variant="ghost" onClick={() => setPolicy({ ...policy, t1_overrides: {} })}><RotateCcw /> Clear all</Button></WithInfo>
        </div>
      )}

      {curveError && <Empty title="Couldn't work out the curves">{curveError.message}</Empty>}
      {!curves ? <Skeleton className="h-[32rem]" /> : (
        <div className="grid gap-5 xl:grid-cols-[17rem_minmax(0,1fr)]">
          <CategoryList catalog={catalog} curves={curves} policy={policy} chosen={chosen} onPick={pick} />
          <Detail key={chosen} catalog={catalog} curves={curves} curve={curves.categories[chosen]} category={chosen} policy={policy} scope={scope}
            onOverride={(v) => setOverride(chosen, v)} />
        </div>
      )}
    </div>
  );
}

function CategoryList({ catalog, curves, policy, chosen, onPick }: { catalog: Catalog; curves: Curves; policy: Policy; chosen: string; onPick: (id: string) => void }) {
  return (
    <nav aria-label="Monitors" className="grid content-start gap-1 sm:grid-cols-2 xl:sticky xl:top-20 xl:grid-cols-1 xl:self-start">
      {catalog.categories.map((c) => {
        const curve = curves.categories[c.id];
        const t = policy.t1_overrides[c.id] ?? policy.t1_threshold;
        const caught = at(curve.caught, curves.thresholds, t);
        const fixed = at(curve.fixed_flagged, curves.thresholds, t);
        return (
          <Hint key={c.id} onClick={() => onPick(c.id)} side="right" go="Select to tune it"
            tip={<Tip value={`${c.name} at ${t.toFixed(2)}${policy.t1_overrides[c.id] != null ? " (its own)" : ""}`}>
              Flags {percent(caught)} of its {curve.vulnerable} vulnerable samples and {percent(fixed)} of their fixes{curve.suggested != null ? `; best gap at ${curve.suggested.toFixed(2)}` : ""}.
            </Tip>}
            className={cn("grid w-full grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs hover:bg-muted",
              chosen === c.id ? "border-foreground bg-accent" : "bg-card")}>
            <span className="min-w-0">
              <span className="block truncate font-medium">{c.short}</span>
              <span className="block text-muted-foreground tabular-nums">{t.toFixed(2)}{policy.t1_overrides[c.id] != null ? " own" : ""} · n {curve.vulnerable}</span>
            </span>
            <span className="space-y-1">
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${(caught ?? 0) * 100}%`, background: SERIES[0] }} /></span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${(fixed ?? 0) * 100}%`, background: SERIES[1] }} /></span>
            </span>
          </Hint>
        );
      })}
      <p className="px-1 pt-1 text-[11px] text-muted-foreground sm:col-span-2 xl:col-span-1">
        <Swatch color={SERIES[0]} className="mr-1 align-middle" />its weakness flagged · <Swatch color={SERIES[1]} className="mr-1 align-middle" />its fixes flagged
      </p>
    </nav>
  );
}

const LINES = [
  { key: "caught", label: "Flags its weakness", color: SERIES[0], help: "Of the vulnerable samples labelled with this category" },
  { key: "fixed_flagged", label: "Flags the fixes", color: SERIES[1], help: "Of the fixed versions of those same samples" },
  { key: "secure_flagged", label: "Flags any secure code", color: REFERENCE, help: "Of every secure sample in a language this monitor covers" },
] as const;

function Detail({ catalog, curves, curve, category, policy, scope, onOverride }: {
  catalog: Catalog; curves: Curves; curve: CategoryCurve; category: string; policy: Policy; scope: Scope; onOverride: (v: number | null) => void;
}) {
  const own = policy.t1_overrides[category];
  const t = own ?? policy.t1_threshold;
  const meta = catalog.categories.find((c) => c.id === category)!;
  const data = curves.thresholds.map((x, i) => ({ t: x, caught: curve.caught[i], fixed_flagged: curve.fixed_flagged[i], secure_flagged: curve.secure_flagged[i], other_flagged: curve.other_flagged[i] }));
  const config: ChartConfig = Object.fromEntries(LINES.map((l) => [l.key, { label: l.label, color: l.color }]));
  const split = scope.split === "both" ? "" : `&split=${scope.split}`;
  const thr = `&threshold=${t.toFixed(2)}`;

  return (
    <div className="min-w-0 space-y-5">
      <Section title={meta.name} topic={`category-${category}`}
        description={<span className="flex flex-wrap gap-x-3 gap-y-1">
          <span>{curve.vulnerable} vulnerable samples, {curve.fixed} fixes, {curve.secure} secure files it applies to</span>
          <span>Flag threshold <strong className="text-foreground">{t.toFixed(2)}</strong> {own != null ? "(its own)" : "(the global one)"}</span>
        </span>}
        actions={<>
          <WithInfo inline name="Failure mode" topic="open-the-failure-mode"><Button size="sm" variant="outline" render={<Link href={`/catalog?c=${category}`} />}><BookOpen /> Failure mode</Button></WithInfo>
          <WithInfo inline name="Its samples" topic="open-its-samples"><Button size="sm" variant="outline" render={<Link href={`/data?target=${category}${split}`} />}><Database /> Its samples</Button></WithInfo>
        </>}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {LINES.map((l) => (
              <span key={l.key} className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full" style={{ background: l.color, borderTop: l.key === "secure_flagged" ? `2px dashed ${l.color}` : undefined, height: l.key === "secure_flagged" ? 0 : undefined }} />{l.label}<InfoButton name={l.label} about={`${l.help}.`} topic={`curve-${l.key.replace("_", "-")}`} />
              </span>
            ))}
            <span className="flex items-center gap-1.5 text-muted-foreground"><span className="h-3 w-0 border-l-2 border-foreground" />this category&apos;s threshold</span>
            {own != null && <span className="flex items-center gap-1.5 text-muted-foreground"><span className="h-3 w-0 border-l-2 border-dashed border-muted-foreground" />global</span>}
          </div>
          <ChartContainer config={config} className="aspect-auto h-72 w-full cursor-crosshair">
            <LineChart data={data} margin={{ top: 10, right: 16, left: -6, bottom: 14 }} accessibilityLayer
              onClick={(state) => { const i = Number(state?.activeIndex); if (Number.isFinite(i) && data[i]) onOverride(data[i].t); }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="t" type="category" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval={1}
                tickFormatter={(v) => Number(v).toFixed(2)}
                label={{ value: "Tier-1 score at which it flags →", position: "insideBottom", offset: -8, fill: "var(--muted-foreground)", fontSize: 11 }} />
              <YAxis domain={[0, 1]} tickLine={false} axisLine={false} width={44} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
              <ChartTooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }} content={({ payload }) => {
                const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!row) return null;
                return (
                  <div className="max-w-72 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-semibold">At {row.t.toFixed(2)}</p>
                    {LINES.map((l) => (
                      <p key={l.key} className="flex items-center gap-1.5"><Swatch color={l.color} />{l.label}: <strong>{percent(row[l.key], 1)}</strong></p>
                    ))}
                    <p className="text-muted-foreground">Other weaknesses flagged as this: {percent(row.other_flagged, 1)}</p>
                    <p className="mt-1 opacity-70">Select to make {row.t.toFixed(2)} this category&apos;s threshold</p>
                  </div>
                );
              }} />
              {own != null && <ReferenceLine x={Math.round(policy.t1_threshold * 20) / 20 || 0.05} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
              <ReferenceLine x={Math.round(t * 20) / 20 || 0.05} stroke="var(--foreground)" strokeWidth={2} />
              {LINES.map((l) => (
                <Line key={l.key} dataKey={l.key} name={l.label} stroke={l.color} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }}
                  strokeDasharray={l.key === "secure_flagged" ? "5 4" : undefined} isAnimationActive={false} connectNulls />
              ))}
            </LineChart>
          </ChartContainer>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <div className="flex justify-between text-xs"><Named name="This category’s threshold" className="font-medium" /><span className="font-mono tabular-nums">{t.toFixed(2)}</span></div>
              <Slider min={0.05} max={1} step={0.05} value={[t]} onValueChange={(v) => onOverride((v as number[])[0])} aria-label={`Threshold for ${meta.short}`} />
            </div>
            {curve.suggested != null && (
              <WithInfo inline name="Use the suggested threshold"><Hint onClick={() => onOverride(curve.suggested)} go="Select to use it"
                tip={<Tip value={`Suggested: ${curve.suggested.toFixed(2)}`}>The score where flagging its weakness beats flagging its fixes by the most, on the {scope.split === "both" ? "whole data" : `${scope.split} half`}. Choose on tune, check on test.</Tip>}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs hover:bg-accent">
                <Sparkles className="size-3.5" /> Use {curve.suggested.toFixed(2)}
              </Hint></WithInfo>
            )}
            {own != null && (
              <WithInfo inline name="Back to the global threshold"><Hint onClick={() => onOverride(null)} go="Select to remove its own threshold" tip={`Back to the global threshold ${policy.t1_threshold.toFixed(2)}, set in the cascade designer.`}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs hover:bg-accent">
                <RotateCcw className="size-3.5" /> Global {policy.t1_threshold.toFixed(2)}
              </Hint></WithInfo>
            )}
          </div>

          <div className="@container">
            <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
              <StatTile label="Flags its weakness" value={percent(at(curve.caught, curves.thresholds, t), 1)} help={`Of ${curve.vulnerable} vulnerable samples labelled ${meta.short}, the share scored ${t.toFixed(2)} or more.`}
                href={`/data?target=${category}&version=vulnerable&flagged=${category}${split}${thr}`} go="Select to list them" />
              <StatTile label="Misses" value={percent(1 - (at(curve.caught, curves.thresholds, t) ?? 0), 1)} help="Its own vulnerable samples scored below the threshold: tier 1 lets them through unless another category is flagged."
                href={`/data?target=${category}&version=vulnerable&unflagged=${category}${split}${thr}`} go="Select to list the misses" />
              <StatTile label="Flags the fixes" value={percent(at(curve.fixed_flagged, curves.thresholds, t), 1)} help="Fixed versions still scored at or above the threshold: the monitor sees the risky call but not the fix."
                href={`/data?target=${category}&version=secure&flagged=${category}${split}${thr}`} go="Select to list them" />
              <StatTile label="Flags other secure code" value={percent(at(curve.secure_flagged, curves.thresholds, t), 1)} help={`Of ${curve.secure} secure files in languages this monitor covers.`}
                href={`/data?version=secure&flagged=${category}${split}${thr}`} go="Select to list them" />
            </div>
          </div>
        </div>
      </Section>
      <Signals category={category} scope={scope} catalog={catalog} />
    </div>
  );
}

type SortKey = "target" | "fixes" | "secure" | "lift" | "weight";

function Signals({ category, scope, catalog }: { category: string; scope: Scope; catalog: Catalog }) {
  const { data, error } = useSignals(category, scope.sources, scope.split);
  const [sort, setSort] = useState<SortKey>("target");
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => {
    const value = (r: SignalStat) => sort === "lift" ? (r.lift ?? (r.counts.target ? 1e6 : -1)) : sort === "weight" ? r.weight : sort === "secure" ? (r.rates.secure ?? 0) : (r.rates[sort] ?? 0);
    return [...(data?.rows ?? [])].sort((a, b) => (a.kind === b.kind ? value(b) - value(a) : a.kind === "signal" ? -1 : 1));
  }, [data, sort]);
  const name = categoryName(catalog.categories, category);
  const head = (key: SortKey, label: string, tip: string, right = false) => (
    <TableHead className={right ? "text-right" : undefined}>
      <span className="inline-flex items-center gap-1">
      <Hint onClick={() => setSort(key)} go={`Select to sort by ${label.toLowerCase()}`} tip={tip}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", sort === key && "text-foreground")}>
        {label}<ArrowDownUp className={cn("size-3", sort === key ? "opacity-100" : "opacity-40")} />
      </Hint>
      <InfoButton name={label} about={tip} topic={`pattern-${key}`} />
      </span>
    </TableHead>
  );
  return (
    <Section title="Which patterns fire where"
      description={data ? `Every pattern in the ${name} monitor, on ${data.sizes.target} samples with its weakness, ${data.sizes.fixes} fixes, ${data.sizes.secure} secure files and ${data.sizes.other_vulnerable} files with other weaknesses. Select a row to list the samples it matches; hover for its regular expression.` : "Matching every pattern against the samples (a few seconds the first time)…"}
      actions={data && <Download name={`patterns-${category}-${scope.split}`} what="this table" header={["kind", "note", "languages", "weight", "on_weakness", "on_fixes", "on_secure", "on_other_weaknesses", "lift", "pattern"]}
        rows={() => rows.map((r) => [r.kind, r.note, r.languages.join(" "), r.weight, r.counts.target, r.counts.fixes, r.counts.secure, r.counts.other_vulnerable, r.lift, r.pattern])} />}>
      {error ? <Empty title="Couldn't count the patterns">{error.message}</Empty> : !data ? <Skeleton className="h-64" /> : (
        <div className="overflow-x-auto">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Pattern" /></TableHead>
                {head("weight", "Weight", "How much one match adds to the score (noisy-OR), or how much a mitigation cuts it", true)}
                {head("target", "On its weakness", `Share of the ${name} vulnerable samples where it matches`)}
                {head("fixes", "On the fixes", "Share of their fixed versions where it still matches")}
                {head("secure", "On secure code", "Share of all secure files (in its languages) where it matches")}
                {head("lift", "Lift", "How many times likelier it is to match its weakness than secure code. Higher is a sharper signal", true)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const firing = r.counts.target + r.counts.secure + r.counts.other_vulnerable;
                const href = `/data?signal=${category}:${r.kind}:${r.index}${scope.split === "both" ? "" : `&split=${scope.split}`}`;
                return (
                  <TableRow key={r.key} className={cn("cursor-pointer", !firing && "opacity-60")} onClick={() => setOpen(open === r.key ? null : r.key)}>
                    <TableCell className="max-w-64">
                      <Hint nested tip={<Tip value={r.kind === "mitigation" ? "Mitigation: lowers the score" : "Signal: raises the score"}><span className="font-mono break-all">{r.pattern}</span></Tip>}
                        className="block">
                        <span className="block truncate text-sm">{r.note}</span>
                        <span className="block truncate text-xs text-muted-foreground">{r.kind === "mitigation" ? "mitigation" : "signal"}{r.languages.length ? ` · ${r.languages.join(", ")}` : " · every language"}</span>
                      </Hint>
                      {open === r.key && (
                        <span className="mt-2 block space-y-2">
                          <pre className="overflow-x-auto rounded bg-muted px-2 py-1 font-mono text-[11px] whitespace-pre-wrap break-all">{r.pattern}</pre>
                          {firing > 0 ? <Link href={href} className="text-xs underline" onClick={(e) => e.stopPropagation()}>List the {firing} samples it matches</Link>
                            : <span className="text-xs text-muted-foreground">It matches none of these samples.</span>}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{r.kind === "mitigation" ? "−" : ""}{r.weight.toFixed(2)}</TableCell>
                    {(["target", "fixes", "secure"] as const).map((g) => (
                      <TableCell key={g} className="w-28">
                        <Hint nested tip={<Tip value={`${r.counts[g]} of ${data.sizes[g]} (${percent(r.rates[g], 1)})`}>{g === "target" ? `${name} vulnerable samples it matches` : g === "fixes" ? "Fixes it still matches" : "Secure files it matches"}</Tip>} className="block">
                          <ScoreBar value={r.rates[g]} color={g === "target" ? SERIES[0] : g === "fixes" ? SERIES[1] : REFERENCE} />
                        </Hint>
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-mono text-xs tabular-nums">{r.lift != null ? `${r.lift.toFixed(1)}×` : r.counts.target ? "only here" : "–"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="mt-2 text-xs text-muted-foreground">A pattern with low lift fires on secure code about as often as on the weakness: it adds false flags for tier 2 to clear. One that never fires may cover code these datasets lack.</p>
        </div>
      )}
    </Section>
  );
}
