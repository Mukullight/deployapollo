"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "cn";
import { ChevronLeft, ChevronRight, Search, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { describePolicy } from "@/components/cascade/charts";
import { Download } from "@/components/cascade/download";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, Named, WithInfo } from "@/components/cascade/info";
import { Empty, OutcomeBadge, Section, Swatch } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { SampleDialog } from "@/components/cascade/sample-dialog";
import { TargetPicker } from "@/components/cascade/target";
import { type Target, useAlerts, useCatalog, useRuns } from "@/lib/api";
import { categoryName, DECIDER, number, OUTCOME, percent, SERIES, sourceName, TIER } from "@/lib/format";
import { useStored } from "@/lib/store";
import type { Catalog, DecisionRow, Decisions, Outcome, Policy } from "@/lib/types";

const PAGE = 40;
const OUTCOMES: Outcome[] = ["caught", "false-alarm", "missed", "quiet"];
const VIEWS = { alerts: "Every alert", all: "Every sample", ...Object.fromEntries(OUTCOMES.map((o) => [o, OUTCOME[o].label])) } as Record<string, string>;
type Sort = "severity" | "score" | "id";

export default function AlertsPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><Alerts /></Suspense>;
}

function Alerts() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: catalog, error } = useCatalog();
  const { data: runs } = useRuns();
  const [stored] = useStored<Policy>(POLICY_KEY);
  const [storedTarget, setTarget] = useStored<Target>("security-cascade:target");
  const [storedPrice] = useStored<number>("security-cascade:price");
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const target: Target = storedTarget ?? { runId: null, sources: catalog?.sources.map((s) => s.id) ?? [], split: "test" };
  const { data, error: queueError, isLoading } = useAlerts(target, catalog ? policy : null, storedPrice ?? catalog?.gpu_price_per_hour ?? 0.35);
  const view = params.get("view") ?? "alerts";
  const [category, setCategory] = useState(params.get("category") ?? "all");
  const [severity, setSeverity] = useState<number | null>(null);
  const [decider, setDecider] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>("severity");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const kept = data.rows.filter((r) =>
      (view === "all" || (view === "alerts" ? Object.keys(r.alerts).length > 0 : r.outcome === view))
      && (category === "all" || r.target === category || category in r.alerts)
      && (severity == null || r.severity === severity)
      && (decider == null || Object.values(r.alerts).includes(decider))
      && (!q || r.id.toLowerCase().includes(q) || r.language.includes(q)));
    const key = (r: DecisionRow) => sort === "severity" ? (r.severity ?? 0) * 10 + r.top : sort === "score" ? r.top : 0;
    return sort === "id" ? kept.sort((a, b) => a.id.localeCompare(b.id)) : kept.sort((a, b) => key(b) - key(a) || a.id.localeCompare(b.id));
  }, [data, view, category, severity, decider, sort, search]);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy) return <Skeleton className="h-[40rem]" />;
  const setView = (next: string) => { router.replace(next === "alerts" ? "/alerts" : `/alerts?view=${next}`, { scroll: false }); setPage(0); };
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const reset = () => { setCategory("all"); setSeverity(null); setDecider(null); setSearch(""); setPage(0); };
  const filtered = category !== "all" || severity != null || decider != null || search;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="The alert queue" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            What a security reviewer would get from your policy: every alert it raises, highest severity first, with the tier that raised it, and the
            weaknesses it let through. Select a sample to read its code and every tier&apos;s answer.
          </p>
        </div>
        <Hint href="/cascade" go="Select to change it in the designer" tip={<Tip value="Your policy">{describePolicy(policy)}{policy.always_tier2.length ? ` · always to tier 2: ${policy.always_tier2.length} categories` : ""}{Object.keys(policy.t1_overrides).length ? ` · ${Object.keys(policy.t1_overrides).length} own thresholds` : ""}</Tip>}
          className="inline-flex max-w-full items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs hover:bg-muted">
          <Workflow className="size-3.5 shrink-0" /><span className="truncate">{describePolicy(policy)}</span>
        </Hint>
      </div>
      <TargetPicker target={target} onChange={(t) => { setTarget(t); setPage(0); }} runs={runs ?? []} sources={catalog.sources.map((s) => s.id)} />

      {queueError && <Empty title="Couldn't replay the policy">{queueError.message}</Empty>}
      {!data ? <Skeleton className="h-[30rem]" /> : (
        <div className={cn("space-y-5", isLoading && "opacity-70 transition-opacity")}>
          <OutcomeCards data={data} view={view} onView={setView} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Alerts by severity" description="The highest severity among each sample's alerts (the catalog's default severity for that category). Select a bar to list those alerts.">
              <BySeverity data={data} chosen={severity} onPick={(s) => { setSeverity(severity === s ? null : s); if (view !== "alerts" && view !== "caught" && view !== "false-alarm") setView("alerts"); setPage(0); }} />
            </Section>
            <Section title="Which tier raised them" description="Each alert, by the tier that decided it. Select one to list only its alerts.">
              <ByTier data={data} chosen={decider} onPick={(d) => { setDecider(decider === d ? null : d); setPage(0); }} />
            </Section>
          </div>

          <Section title={`${VIEWS[view] ?? "Samples"}: ${number(rows.length)}`} name={VIEWS[view] ?? "Samples"} topic={`queue-${view}`}
            description={!data.applied.use_t2 && !data.applied.use_t3 ? "Only tier 1 has answers here, so every flag is an alert. Pick a run above to replay the full cascade." : "Replayed over the run's recorded answers; nothing reruns."}
            actions={<Download name={`alert-queue-${view}`} what="this list" header={["id", "outcome", "labelled", "language", "source", "half", "severity", "alerts", "raised_by", "top_tier1", "right_category"]}
              rows={() => rows.map((r) => [r.id, r.outcome, r.target, r.language, r.source, r.split, r.severity, Object.keys(r.alerts).join(" "),
                Object.values(r.alerts).map((d) => DECIDER[d]).join(" "), r.top, r.right_category])} />}>
            <div className="mb-4 flex flex-wrap items-end gap-2">
              <div className="flex flex-wrap gap-1" role="group" aria-label="Which samples">
                {Object.entries(VIEWS).map(([key, label]) => (
                  <WithInfo key={key} inline name={label} topic={`queue-${key}`} on={view === key}><button type="button" aria-pressed={view === key} onClick={() => setView(key)}
                    title={key === "alerts" ? "Caught and false alarms" : key === "all" ? "Every sample, alerted or not" : OUTCOME[key as Outcome].help}
                    className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", view === key && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
                    {label}
                  </button></WithInfo>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5"><Select value={category} onValueChange={(v) => { setCategory(String(v ?? "all")); setPage(0); }}>
                <SelectTrigger className="h-8 w-48 bg-background text-sm" aria-label="Category" title="Labelled with, or alerted for, this category">
                  <SelectValue>{category === "all" ? "Every category" : categoryName(catalog.categories, category)}</SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="all">Every category</SelectItem>
                  {[...catalog.categories.map((c) => c.id), "other"].map((c) => <SelectItem key={c} value={c}>{categoryName(catalog.categories, c)}</SelectItem>)}
                </SelectContent>
              </Select><InfoButton name="Category" topic="queue-category" /></span>
              <span className="inline-flex items-center gap-1.5"><Select value={sort} onValueChange={(v) => setSort((v ?? "severity") as Sort)}>
                <SelectTrigger className="h-8 w-44 bg-background text-sm" aria-label="Order" title="Order of the queue">
                  <SelectValue>{sort === "severity" ? "Severity first" : sort === "score" ? "Tier-1 score first" : "By sample id"}</SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="severity">Severity first</SelectItem>
                  <SelectItem value="score">Tier-1 score first</SelectItem>
                  <SelectItem value="id">By sample id</SelectItem>
                </SelectContent>
              </Select><InfoButton name="Order" topic="queue-order" /></span>
              <label className="relative">
                <Search className="pointer-events-none absolute top-2 left-2 size-4 text-muted-foreground" />
                <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Sample id or language" className="h-8 w-48 pl-8" aria-label="Find a sample" />
              </label>
              {filtered && <WithInfo inline name="Clear filters" topic="clear-the-queue-filters"><Button size="sm" variant="ghost" onClick={reset}>Clear filters{severity != null ? ` (severity ${severity})` : ""}{decider != null ? ` (${DECIDER[decider]})` : ""}</Button></WithInfo>}
            </div>
            {rows.length === 0 ? <Empty title="Nothing here">No sample matches these filters under this policy.</Empty> : (
              <>
                <Queue rows={shown} catalog={catalog} onOpen={setOpen} />
                <div className="mt-3 flex items-center justify-end gap-2 text-sm">
                  <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
                  <WithInfo beside name="Previous page"><Button size="icon-sm" variant="outline" aria-label="Previous page" title="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button></WithInfo>
                  <WithInfo beside name="Next page"><Button size="icon-sm" variant="outline" aria-label="Next page" title="Next page" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight /></Button></WithInfo>
                </div>
              </>
            )}
          </Section>
        </div>
      )}
      <SampleDialog id={open} runId={target.runId} threshold={policy.t1_threshold} ids={rows.map((r) => r.id)} onClose={() => setOpen(null)} onOpen={setOpen} />
      <p className="text-xs text-pretty text-muted-foreground">Severities are the catalog&apos;s defaults, written by Claude and not checked by a security reviewer; a real triage would judge each finding.</p>
    </div>
  );
}

function OutcomeCards({ data, view, onView }: { data: Decisions; view: string; onView: (v: string) => void }) {
  const vulnerable = data.counts.caught + data.counts.missed;
  const secure = data.counts["false-alarm"] + data.counts.quiet;
  const alerts = data.counts.caught + data.counts["false-alarm"];
  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-5">
        <WithInfo name="Alerts to review" className="min-w-0">
        <Hint onClick={() => onView("alerts")} go="Select to list every alert"
          tip={<Tip value={`${alerts} alerts`}>{percent(alerts ? data.counts.caught / alerts : null, 1)} of them are on vulnerable code (precision).</Tip>}
          className={cn("block size-full space-y-1 rounded-xl bg-card p-4 text-left ring-1 ring-foreground/10 hover:ring-foreground/30", view === "alerts" && "ring-2 ring-foreground")}>
          <span className="block text-xs font-medium text-muted-foreground">Alerts to review</span>
          <span className="block text-2xl font-semibold tabular-nums">{number(alerts)}</span>
          <span className="block text-xs text-muted-foreground">{percent(alerts ? data.counts.caught / alerts : null)} real</span>
        </Hint>
        </WithInfo>
        {OUTCOMES.map((o) => {
          const whole = o === "caught" || o === "missed" ? vulnerable : secure;
          return (
            <WithInfo key={o} name={OUTCOME[o].label} about={OUTCOME[o].help} topic={`outcome-${o}`} className="min-w-0">
            <Hint onClick={() => onView(o)} go="Select to list them"
              tip={<Tip value={`${data.counts[o]} of ${whole} ${o === "caught" || o === "missed" ? "vulnerable" : "secure"} samples`}>{OUTCOME[o].help}</Tip>}
              className={cn("block size-full space-y-1 rounded-xl bg-card p-4 text-left ring-1 ring-foreground/10 hover:ring-foreground/30", view === o && "ring-2 ring-foreground")}>
              <OutcomeBadge outcome={o} className="text-muted-foreground" />
              <span className="block text-2xl font-semibold tabular-nums">{number(data.counts[o])}</span>
              <span className="block text-xs text-muted-foreground">{percent(whole ? data.counts[o] / whole : null, 1)} of {o === "caught" || o === "missed" ? "vulnerable" : "secure"}</span>
            </Hint>
            </WithInfo>
          );
        })}
      </div>
    </div>
  );
}

function BySeverity({ data, chosen, onPick }: { data: Decisions; chosen: number | null; onPick: (s: number) => void }) {
  const levels = Array.from({ length: 10 }, (_, i) => 10 - i);
  const counts = levels.map((s) => ({
    s, caught: data.rows.filter((r) => r.severity === s && r.outcome === "caught").length,
    false: data.rows.filter((r) => r.severity === s && r.outcome === "false-alarm").length,
  })).filter((c) => c.caught + c.false > 0);
  const top = Math.max(1, ...counts.map((c) => c.caught + c.false));
  if (!counts.length) return <p className="text-sm text-muted-foreground">No alerts under this policy.</p>;
  return (
    <div className="space-y-3">
      <ul className="space-y-1.5">
        {counts.map((c) => (
          <li key={c.s}>
            <Hint onClick={() => onPick(c.s)} go={chosen === c.s ? "Select to show every severity" : "Select to list only these"}
              tip={<Tip value={`Severity ${c.s}: ${c.caught + c.false} alerts`}>{c.caught} on vulnerable code, {c.false} false alarms ({percent(c.false / (c.caught + c.false))}).</Tip>}
              className={cn("grid w-full grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 rounded px-1 py-0.5 text-left text-xs hover:bg-muted", chosen === c.s && "bg-accent")}>
              <span className="font-medium">Severity {c.s}</span>
              <span className="flex items-center gap-2">
                <span className="flex h-3 gap-[2px]" style={{ width: `${((c.caught + c.false) / top) * 82}%` }}>
                  {c.caught > 0 && <span className="h-full rounded-l-[3px] last:rounded-r-[4px]" style={{ width: `${(c.caught / (c.caught + c.false)) * 100}%`, background: OUTCOME.caught.color }} />}
                  {c.false > 0 && <span className="h-full first:rounded-l-[3px] rounded-r-[4px]" style={{ width: `${(c.false / (c.caught + c.false)) * 100}%`, background: OUTCOME["false-alarm"].color }} />}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{c.caught} · {c.false}</span>
              </span>
            </Hint>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Swatch color={OUTCOME.caught.color} />On vulnerable code (first number)</span>
        <span className="flex items-center gap-1.5"><Swatch color={OUTCOME["false-alarm"].color} />False alarms (second)</span>
      </div>
    </div>
  );
}

function ByTier({ data, chosen, onPick }: { data: Decisions; chosen: number | null; onPick: (d: number) => void }) {
  const tiers = [1, 2, 3].map((d) => {
    let real = 0, wrong = 0;
    for (const r of data.rows) for (const tier of Object.values(r.alerts)) if (tier === d) { if (r.vulnerable) real++; else wrong++; }
    return { d, real, wrong };
  });
  const top = Math.max(1, ...tiers.map((t) => t.real + t.wrong));
  const colour = { 1: "var(--reference)", 2: TIER[2].color, 3: TIER[3].color } as Record<number, string>;
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {tiers.map((t) => (
          <li key={t.d}>
            <Hint onClick={() => onPick(t.d)} go={chosen === t.d ? "Select to show every tier" : "Select to list only its alerts"}
              tip={<Tip value={`${DECIDER[t.d]}: ${t.real + t.wrong} alerts`}>{t.real} on vulnerable samples, {t.wrong} on secure ones. {t.d === 1 ? "These are escalated flags no tier answered, counted as alerts by the unresolved rule." : ""}</Tip>}
              className={cn("grid w-full grid-cols-[9rem_minmax(0,1fr)] items-center gap-3 rounded px-1 py-1 text-left text-xs hover:bg-muted", chosen === t.d && "bg-accent")}>
              <span className="flex items-center gap-1.5 font-medium"><Swatch color={colour[t.d]} />{DECIDER[t.d]}</span>
              <span className="flex items-center gap-2">
                <span className="h-3 rounded-r-[4px]" style={{ width: `${((t.real + t.wrong) / top) * 62}%`, minWidth: t.real + t.wrong ? 2 : 0, background: colour[t.d] }} />
                <span className="font-mono text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">{t.real + t.wrong} ({t.wrong} false)</span>
              </span>
            </Hint>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">A sample with alerts in several categories counts once per alert here.</p>
    </div>
  );
}

function Queue({ rows, catalog, onOpen }: { rows: DecisionRow[]; catalog: Catalog; onOpen: (id: string) => void }) {
  const cols = "@4xl:grid-cols-[7.5rem_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.6fr)_4.5rem_4.5rem]";
  return (
    <div className="@container">
      <div className={cn("hidden gap-3 border-b px-3 pb-2 text-xs font-medium text-muted-foreground @4xl:grid", cols)}>
        <Named name="Outcome" about="What happened to the sample under this policy" />
        <Named name="Sample" about="Its id, dataset, language and half" />
        <Named name="Labelled" about="The weakness its pair is labelled with" />
        <Named name="Alerts" about="Categories alerted, and the tier that raised each. Bold: the labelled category" />
        <Named name="Severity" about="The highest default severity among its alerts (1 to 10)" className="justify-end" />
        <Named name="Tier 1" about="The highest tier-1 score of any category" className="justify-end" topic="top-tier-1-score" />
      </div>
      <ul className="divide-y">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onOpen(r.id)} title={`Open ${r.id}`}
              className={cn("grid w-full grid-cols-2 items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none", cols)}>
              <Hint nested tip={OUTCOME[r.outcome].help}><OutcomeBadge outcome={r.outcome} /></Hint>
              <span className="col-span-2 min-w-0 @4xl:col-span-1 @max-4xl:order-first">
                <span className="block truncate font-mono text-xs">{r.id}</span>
                <span className="block truncate text-xs text-muted-foreground">{sourceName(r.source)} · {r.language} · {r.split}</span>
              </span>
              <Hint nested tip={r.target === "other" ? "A weakness outside the catalog: no specialist" : `${categoryName(catalog.categories, r.target, false)}${r.vulnerable ? "" : " (fixed in this version)"}`}
                className="min-w-0 truncate text-xs">
                {r.vulnerable ? "" : "Fixed · "}{categoryName(catalog.categories, r.target)}
              </Hint>
              <span className="col-span-2 flex min-w-0 flex-wrap gap-1 @4xl:col-span-1">
                {Object.entries(r.alerts).sort((a, b) => (b[0] === r.target ? 1 : 0) - (a[0] === r.target ? 1 : 0)).map(([c, d]) => (
                  <Hint key={c} nested tip={<Tip value={`${categoryName(catalog.categories, c, false)}, raised by ${DECIDER[d]}`}>
                    Tier 1 {r.top.toFixed(2)} top score{r.p2[c] != null ? ` · tier 2 P(yes) ${r.p2[c].toFixed(2)}` : ""}{r.p3[c] != null ? ` · tier 3 ${r.p3[c].toFixed(2)}` : ""}
                    {c === r.target ? ". The labelled weakness." : "."}</Tip>}
                    className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]", c === r.target && "border-foreground font-semibold")}>
                    <Swatch color={d === 1 ? "var(--reference)" : d === 2 ? SERIES[1] : SERIES[2]} className="size-2" />{categoryName(catalog.categories, c)}
                  </Hint>
                ))}
                {!Object.keys(r.alerts).length && (
                  <span className="text-xs text-muted-foreground">
                    {r.dismissed.length ? `Tier 2 dropped ${r.dismissed.map((c) => categoryName(catalog.categories, c)).join(", ")}` : r.to_t2.length ? "Escalated, then dropped" : "Nothing flagged"}
                  </span>
                )}
              </span>
              <span className="text-xs tabular-nums @4xl:text-right"><span className="text-muted-foreground @4xl:hidden">Severity </span>{r.severity ?? "–"}</span>
              <span className="font-mono text-xs tabular-nums @4xl:text-right"><span className="font-sans text-muted-foreground @4xl:hidden">Tier 1 </span>{r.top.toFixed(2)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Chip colours: <Swatch color={SERIES[1]} className="mx-1 size-2 align-middle" />tier 2 raised it, <Swatch color={SERIES[2]} className="mx-1 size-2 align-middle" />tier 3,
        <Swatch color="var(--reference)" className="mx-1 size-2 align-middle" />an escalated flag nobody resolved. <Link className="underline" href="/cascade">Change the policy</Link>.
      </p>
    </div>
  );
}
