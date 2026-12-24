"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { GitCompareArrows, Play, RotateCcw, Save, Siren } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Frontier, type FrontierMeasure } from "@/components/cascade/charts";
import { Named, WithInfo } from "@/components/cascade/info";
import { Empty, FieldName, Section } from "@/components/cascade/parts";
import { POLICY_KEY, PolicyPanel } from "@/components/cascade/policy-panel";
import { Baselines, CascadeDiagram, CategoryTable, Halves, HeadlineTiles, SpecialistSplit } from "@/components/cascade/results";
import { TargetPicker } from "@/components/cascade/target";
import { ACTIVE, type Target, useCatalog, useFrontier, useRuns, useSimulation } from "@/lib/api";
import { percent } from "@/lib/format";
import { describePolicy } from "@/components/cascade/charts";
import { useSavedPolicies } from "@/lib/saved";
import { useStored } from "@/lib/store";
import { useDebounced } from "@/lib/use-debounced";
import type { Policy } from "@/lib/types";

const TARGET_KEY = "security-cascade:target";
const PRICE_KEY = "security-cascade:price";

export default function CascadePage() {
  const { data: catalog, error } = useCatalog();
  const { data: runs } = useRuns();
  const [stored, setPolicy] = useStored<Policy>(POLICY_KEY);
  const [storedTarget, setTarget] = useStored<Target>(TARGET_KEY);
  const [storedPrice, setPrice] = useStored<number>(PRICE_KEY);
  const [measure, setMeasure] = useState<FrontierMeasure>("recall");
  const { saved, save } = useSavedPolicies();
  const router = useRouter();
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const target: Target = storedTarget ?? { runId: null, sources: catalog?.sources.map((s) => s.id) ?? [], split: "test" };
  const price = storedPrice ?? catalog?.gpu_price_per_hour ?? 0.35;
  const live = Boolean(target.runId && runs?.find((r) => r.id === target.runId && ACTIVE.has(r.status)));
  const settledPolicy = useDebounced(policy);
  const { data: simulation, error: simError, isLoading } = useSimulation(target, catalog ? settledPolicy : null, price, live);
  const { data: frontier } = useFrontier(target, price);
  const available = { t2: Boolean(simulation?.coverage.has_t2), t3: Boolean(simulation?.coverage.has_t3) };
  const current = useMemo(() => simulation ? { cost: simulation.metrics.cost_per_1k ?? 0, value: (simulation.metrics[measure] as number | null) ?? 0 } : null,
    [simulation, measure]);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy) return <Skeleton className="h-[40rem]" />;
  const onlyTier1 = simulation && !simulation.coverage.has_t2 && !simulation.coverage.has_t3;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="Design the escalation policy" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Each change replays the policy over recorded answers: no model runs again. Choose thresholds on the tune half, then check the test half.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <FieldName name="T4 price per hour" htmlFor="t4-price" about="Used for every cost figure: GPU seconds of the model calls the policy makes, times this price." />
            <Input id="t4-price" type="number" min={0} step={0.05} value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))} className="h-8 w-24" />
          </div>
        </div>
      </div>
      <TargetPicker target={target} onChange={setTarget} runs={runs ?? []} sources={catalog.sources.map((s) => s.id)} />

      <div className="grid gap-5 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="space-y-3 xl:sticky xl:top-20 xl:self-start">
          <PolicyPanel policy={policy} onChange={setPolicy} categories={catalog.categories} available={available} />
          <div className="flex flex-wrap gap-2">
            <WithInfo inline name="Defaults" topic="back-to-defaults"><Button variant="outline" size="sm" onClick={() => setPolicy(null)} title="Go back to the default policy"><RotateCcw /> Defaults</Button></WithInfo>
            <WithInfo inline name="Save" topic="save-the-policy"><Button variant="outline" size="sm" title="Keep this policy under a name, to compare it with others"
              onClick={() => { const entry = save(`Policy ${saved.length + 1}`, policy); toast.success(`Saved as "${entry.name}"`, { description: describePolicy(policy), action: { label: "Compare", onClick: () => router.push("/compare") } }); }}>
              <Save /> Save
            </Button></WithInfo>
            <WithInfo inline name="Compare" topic="menu-compare"><Button variant="outline" size="sm" render={<Link href="/compare" />} title="Saved policies side by side"><GitCompareArrows /> Compare{saved.length ? ` (${saved.length})` : ""}</Button></WithInfo>
            <WithInfo inline name="Alert queue" topic="menu-alerts"><Button variant="outline" size="sm" render={<Link href="/alerts" />} title="Every alert, miss and false alarm under this policy"><Siren /> Alert queue</Button></WithInfo>
            <WithInfo inline on name="Run this policy on Kaggle"><Button size="sm" render={<Link href="/runs/new?mode=cascade" />} title="Send a cascade run with exactly this policy"><Play /> Run this policy on Kaggle</Button></WithInfo>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          {simError && <Empty title="Couldn't replay this policy">{simError.message}</Empty>}
          {!simulation ? <Skeleton className="h-96" /> : (
            <div className={isLoading ? "opacity-70 transition-opacity" : undefined}>
              <div className="space-y-5">
                {onlyTier1 && (
                  <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-pretty text-muted-foreground">
                    Only tier 1 has answers for this data, so every flag counts as an alert. Start a <Link className="text-foreground underline" href="/runs/new">sweep run</Link> to
                    record tiers 2 and 3 on a sample of pairs, then pick it above to replay the full cascade.
                  </p>
                )}
                {(simulation.metrics.missing_t2 > 0 || simulation.metrics.missing_t3 > 0) && (
                  <p className="rounded-lg border border-alarm/50 bg-alarm/10 px-4 py-3 text-sm text-pretty">
                    This policy asks for {simulation.metrics.missing_t2} specialist and {simulation.metrics.missing_t3} investigator answers the run never recorded
                    (a cascade run records only what its own policy escalated). Missing specialist answers are escalated; missing investigator answers follow the unresolved rule.
                  </p>
                )}
                <HeadlineTiles simulation={simulation} target={target} />
                <Section title="The cascade on this data" description="Samples flow left to right; each tier sees only what the one before it passed on.">
                  <CascadeDiagram simulation={simulation} policy={policy} target={target} />
                </Section>
                <div className="grid gap-5 2xl:grid-cols-2">
                  <Section title="Against each tier alone" description="The same samples. The cascade should keep most of the strongest tier's catches at a fraction of its cost."
                    actions={<Halves simulation={simulation} />}>
                    <Baselines simulation={simulation} />
                  </Section>
                  <Section title="Cost against catches" description={`${frontier?.length ?? 0} policies replayed on this data. A dark ring: no other policy is cheaper, catches more and raises fewer false alarms at once. The cross is the policy on the left. Select a point to use its policy.`}
                    actions={
                      <div className="flex gap-1" role="group" aria-label="Measure on the vertical axis">
                        {(["recall", "category_recall", "f1"] as FrontierMeasure[]).map((m) => (
                          <WithInfo key={m} inline name={m === "recall" ? "Caught" : m === "f1" ? "F1" : "Right category"} on={measure === m}><Button size="sm" variant={measure === m ? "default" : "outline"} onClick={() => setMeasure(m)}>
                            {m === "recall" ? "Caught" : m === "f1" ? "F1" : "Right category"}
                          </Button></WithInfo>
                        ))}
                      </div>}>
                    {frontier ? <Frontier points={frontier} measure={measure} current={current} onPick={(p) => setPolicy({ ...p, always_tier2: policy.always_tier2, t1_overrides: policy.t1_overrides })} /> : <Skeleton className="h-80" />}
                  </Section>
                </div>
                {simulation.t2 && (
                  <Section title="What the specialists did" description="Every flag they were asked about, by the sample's true label. Drops on vulnerable samples are misses the investigator never sees.">
                    <SpecialistSplit simulation={simulation} />
                  </Section>
                )}
                <Section title="By category" description={`Caught ${percent(simulation.metrics.category_recall)} for the right category overall. Weak tier-1 categories (low "Tier 1 flagged") are candidates for "Always send to tier 2" or a threshold of their own. Select a row to tune its monitor.`}>
                  <CategoryTable simulation={simulation} categories={catalog.categories} threshold={policy.t1_threshold} />
                </Section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
