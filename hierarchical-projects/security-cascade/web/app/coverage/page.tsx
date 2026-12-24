"use client";

import { useState } from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Download } from "@/components/cascade/download";
import { HeatLegend, Heatmap } from "@/components/cascade/heatmap";
import { Tip } from "@/components/cascade/hint";
import { Named, WithInfo } from "@/components/cascade/info";
import { Empty, FieldName, Section, StatTile } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { type Scope, SCOPE_KEY, ScopePicker } from "@/components/cascade/target";
import { useCatalog, useConfusion } from "@/lib/api";
import { categoryName, number, percent } from "@/lib/format";
import { useStored } from "@/lib/store";
import { useDebounced } from "@/lib/use-debounced";
import type { Catalog, Confusion, Policy } from "@/lib/types";

type Side = "vulnerable" | "secure";

export default function CoveragePage() {
  const { data: catalog, error } = useCatalog();
  const [storedScope, setScope] = useStored<Scope>(SCOPE_KEY);
  const [stored] = useStored<Policy>(POLICY_KEY);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [side, setSide] = useState<Side>("vulnerable");
  const scope: Scope = storedScope ?? { sources: catalog?.sources.map((s) => s.id) ?? [], split: "both" };
  const t = threshold ?? stored?.t1_threshold ?? catalog?.defaults.policy.t1_threshold ?? 0.3;
  const settled = useDebounced(t, 200);
  const { data, error: dataError, isLoading } = useConfusion(scope.sources, scope.split, settled);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog) return <Skeleton className="h-[40rem]" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="What the fast monitors cover" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            A specialist only helps if tier 1 sends it the right question. These grids show, for each labelled weakness, which categories tier 1 actually flags, and in
            which languages each monitor works. Every cell opens the samples behind it.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <ScopePicker scope={scope} onChange={setScope} sources={catalog.sources.map((s) => s.id)} />
          <div className="w-48 space-y-2">
            <span className="flex items-center justify-between text-xs font-medium">
              <FieldName name="Flag at score" about="The tier-1 threshold for these grids. It starts at the global threshold in the cascade designer; per-category thresholds are not applied here." />
              <span className="font-mono tabular-nums">{t.toFixed(2)}</span>
            </span>
            <Slider min={0.05} max={1} step={0.05} value={[t]} onValueChange={(v) => setThreshold((v as number[])[0])} aria-label="Tier 1 threshold" />
          </div>
        </div>
      </div>

      {dataError && <Empty title="Couldn't build the grids">{dataError.message}</Empty>}
      {!data ? <Skeleton className="h-[36rem]" /> : (
        <div className={cn("space-y-5", isLoading && "opacity-70 transition-opacity")}>
          <Headline data={data} catalog={catalog} scope={scope} />
          <Section title="Labelled weakness against the categories flagged"
            description={side === "vulnerable"
              ? "Each row is the weakness a vulnerable sample is labelled with; each cell is the share of those samples tier 1 flags for the column's category. Outlined cells are the right category. A row's mass far from its outlined cell means the right specialist is never asked."
              : "The same for the fixed versions: what tier 1 still flags after the fix. High outlined cells mean the monitor sees the risky call but not the fix."}
            actions={<>
              <div className="flex gap-1" role="group" aria-label="Which samples">
                {(["vulnerable", "secure"] as Side[]).map((s) => (
                  <WithInfo key={s} inline name={s === "vulnerable" ? "Vulnerable samples" : "Their fixes"} topic={`side-${s}`} on={side === s}><button type="button" aria-pressed={side === s} onClick={() => setSide(s)}
                    title={s === "vulnerable" ? "Rows of vulnerable samples" : "Rows of their fixes"}
                    className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", side === s && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
                    {s === "vulnerable" ? "Vulnerable samples" : "Their fixes"}
                  </button></WithInfo>
                ))}
              </div>
              <Download name={`confusion-${side}-${scope.split}-${t.toFixed(2)}`} what="this grid" header={["labelled", "samples", "none", ...data.columns]}
                rows={() => data.rows.filter((r) => data[side][r]).map((r) => [r, data[side][r].n, data[side][r].none, ...data.columns.map((c) => data[side][r].flags[c] ?? 0)])} />
            </>}>
            <Matrix data={data} catalog={catalog} side={side} scope={scope} />
          </Section>
          <Section title="Each monitor in each language"
            description="The share of a category's vulnerable samples, written in that language, that tier 1 flags for that category. Blank: no samples. Grey: the monitor does not cover the language (n/a: it has samples only tier 3 can catch)."
            actions={<Download name={`languages-${scope.split}-${t.toFixed(2)}`} what="this grid" header={["language", "category", "vulnerable", "flagged", "secure", "secure_flagged"]}
              rows={() => Object.entries(data.languages).flatMap(([lang, cells]) => Object.entries(cells).map(([c, v]) => [lang, c, v.vulnerable, v.caught, v.secure, v.flagged]))} />}>
            <Languages data={data} catalog={catalog} scope={scope} />
          </Section>
        </div>
      )}
      <p className="text-xs text-pretty text-muted-foreground">The catalog, its severities and the tier-1 patterns were written by Claude and have not been checked by a security reviewer.</p>
    </div>
  );
}

const splitParam = (scope: Scope) => (scope.split === "both" ? "" : `&split=${scope.split}`);

function Headline({ data, catalog, scope }: { data: Confusion; catalog: Catalog; scope: Scope }) {
  const rows = catalog.categories.map((c) => c.id).filter((id) => data.vulnerable[id]);
  const total = rows.reduce((s, id) => s + data.vulnerable[id].n, 0);
  const right = rows.reduce((s, id) => s + (data.vulnerable[id].flags[id] ?? 0), 0);
  const none = rows.reduce((s, id) => s + data.vulnerable[id].none, 0);
  const wrongOnly = rows.reduce((s, id) => {
    const cell = data.vulnerable[id];
    return s + (cell.n - cell.none - (cell.flags[id] ?? 0));
  }, 0);
  const thr = `&threshold=${data.threshold.toFixed(2)}`;
  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <StatTile label="Samples with a specialist" value={number(total)} help="Vulnerable samples whose weakness is one of the 16 categories, so a specialist exists for it."
          href={`/data?version=vulnerable${splitParam(scope)}`} go="Select to list the vulnerable samples" />
        <StatTile label="Right category flagged" value={percent(total ? right / total : null, 1)} help="Tier 1 flags the labelled category, so its own specialist is asked."
          href={`/data?version=vulnerable&flag=target${splitParam(scope)}${thr}`} go="Select to list them" />
        <StatTile label="Only other categories" value={percent(total ? wrongOnly / total : null, 1)} help="Flagged, but never for the labelled category: the wrong specialists are asked and only tier 3 can catch it."
          href={`/data?version=vulnerable&flag=any${splitParam(scope)}${thr}`} go="Select to list every flagged vulnerable sample" />
        <StatTile label="Nothing flagged" value={percent(total ? none / total : null, 1)} help="No category reaches the threshold: the cascade stops at tier 1 and the weakness is missed."
          href={`/data?flag=missed${splitParam(scope)}${thr}`} go="Select to list tier 1's misses" />
      </div>
    </div>
  );
}

function Matrix({ data, catalog, side, scope }: { data: Confusion; catalog: Catalog; side: Side; scope: Scope }) {
  const rows = data.rows.filter((r) => data[side][r]);
  const thr = `&threshold=${data.threshold.toFixed(2)}`;
  const columns = [...data.columns.map((c) => ({ id: c, label: categoryName(catalog.categories, c), href: `/monitors?c=${c}` })), { id: "none", label: "Nothing flagged" }];
  return (
    <div className="space-y-3">
      <Heatmap corner="Labelled ↓  ·  flagged →" topic="grid-labelled-by-flagged"
        rows={rows.map((r) => ({ id: r, label: categoryName(catalog.categories, r), href: r === "other" ? undefined : `/catalog?c=${r}` }))}
        columns={columns}
        rowTip={(r) => <Tip value={categoryName(catalog.categories, r, false)}>{data[side][r].n} {side === "vulnerable" ? "vulnerable samples" : "fixes"}. {r === "other" ? "No specialist exists for these." : "Select to read the failure mode."}</Tip>}
        columnTip={(c) => c === "none" ? "No category reaches the threshold" : <Tip value={categoryName(catalog.categories, c, false)}>Select to tune its monitor</Tip>}
        cell={(r, c) => {
          const row = data[side][r];
          const count = c === "none" ? row.none : row.flags[c] ?? 0;
          const share = row.n ? count / row.n : 0;
          const own = r === c;
          const base = `/data?version=${side}&target=${r}${splitParam(scope)}${thr}`;
          return {
            share, text: count ? percent(share) : "·", strong: own,
            href: count ? (c === "none" ? `${base}&flag=none` : `${base}&flagged=${c}`) : undefined,
            tip: <Tip value={`${count} of ${row.n} (${percent(share, 1)})`}>
              {c === "none" ? `${side === "vulnerable" ? "Vulnerable samples" : "Fixes"} labelled ${categoryName(catalog.categories, r)} where nothing reaches ${data.threshold.toFixed(2)}.`
                : `${side === "vulnerable" ? "Vulnerable samples" : "Fixes"} labelled ${categoryName(catalog.categories, r)} that tier 1 flags as ${categoryName(catalog.categories, c)}.`}
              {own && side === "vulnerable" ? " The right specialist is asked." : own ? " The fix did not lower this monitor's score enough." : ""}
            </Tip>,
          };
        }} />
      <HeatLegend label={`of the row's ${side === "vulnerable" ? "vulnerable samples" : "fixes"}`} />
    </div>
  );
}

function Languages({ data, catalog, scope }: { data: Confusion; catalog: Catalog; scope: Scope }) {
  const languages = Object.keys(data.languages);
  const thr = `&threshold=${data.threshold.toFixed(2)}`;
  const covers = (c: string, lang: string) => catalog.categories.find((x) => x.id === c)?.languages.includes(lang) ?? false;
  return (
    <div className="space-y-3">
      <Heatmap corner="Category ↓  ·  language →" topic="grid-category-by-language"
        rows={catalog.categories.map((c) => ({ id: c.id, label: c.short, href: `/monitors?c=${c.id}` }))}
        columns={languages.map((l) => ({ id: l, label: l, href: `/data?language=${l}${splitParam(scope)}` }))}
        rowTip={(r) => <Tip value={categoryName(catalog.categories, r, false)}>Select to tune its monitor</Tip>}
        columnTip={(l) => <Tip value={l}>{number(Object.values(data.languages[l]).reduce((s, v) => s + v.vulnerable, 0))} vulnerable samples with a category. Select to list every sample in {l}.</Tip>}
        cell={(r, l) => {
          const cell = data.languages[l]?.[r];
          if (!covers(r, l)) return cell?.vulnerable ? {
            share: null, text: "n/a", muted: true, href: `/data?target=${r}&language=${l}&version=vulnerable${splitParam(scope)}`,
            tip: <Tip value={`${cell.vulnerable} vulnerable samples, no monitor`}>The {categoryName(catalog.categories, r)} monitor does not cover {l}, so only tier 3 can catch these.</Tip>,
          } : null;
          if (!cell?.vulnerable) return { share: null, text: "", tip: `No ${categoryName(catalog.categories, r)} samples in ${l}.` };
          const share = cell.caught / cell.vulnerable;
          return {
            share, text: percent(share),
            href: `/data?target=${r}&language=${l}&version=vulnerable${splitParam(scope)}${thr}`,
            tip: <Tip value={`${cell.caught} of ${cell.vulnerable} flagged (${percent(share, 1)})`}>
              {categoryName(catalog.categories, r)} in {l}. Its fixes: {cell.flagged} of {cell.secure} still flagged.
            </Tip>, go: "Select to list the vulnerable ones",
          };
        }} />
      <HeatLegend label="of that category's vulnerable samples in that language" />
      <p className="text-xs text-muted-foreground">Cells with a handful of samples swing widely; hover for the counts before reading much into one.</p>
    </div>
  );
}
