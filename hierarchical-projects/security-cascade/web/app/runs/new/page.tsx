"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "cn";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { describePolicy } from "@/components/cascade/charts";
import { Named, topicId, WithInfo } from "@/components/cascade/info";
import { Empty, FieldName, Section } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { ApiError, post, useCatalog } from "@/lib/api";
import { categoryName, number, sourceName } from "@/lib/format";
import { useStored } from "@/lib/store";
import { useDebounced } from "@/lib/use-debounced";
import type { Catalog, Estimate, ModelOption, Policy, Run, RunConfig, TierModel } from "@/lib/types";

export default function NewRunPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><NewRun /></Suspense>;
}

function NewRun() {
  const { data: catalog, error } = useCatalog();
  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog) return <Skeleton className="h-[40rem]" />;
  return <Form catalog={catalog} />;
}

/** One choice, with its "?". topic is its entry in lib/topics.ts. */
function Toggle({ on, onClick, name, topic, children = name }: { on: boolean; onClick: () => void; name: string; topic: string; children?: React.ReactNode }) {
  return (
    <WithInfo inline name={name} topic={topic} on={on}><button type="button" onClick={onClick} aria-pressed={on}
      className={cn("rounded-md border px-2.5 py-1.5 text-xs hover:bg-accent", on && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
      {children}
    </button></WithInfo>
  );
}

function Field({ label, help, topic, children }: { label: string; help: string; topic?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <FieldName name={label} about={help} topic={topic} />
      {children}
    </div>
  );
}

function Form({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const params = useSearchParams();
  const [policy] = useStored<Policy>(POLICY_KEY);
  const [config, setConfig] = useState<RunConfig>(() => ({
    ...catalog.defaults.run,
    mode: params.get("mode") === "cascade" ? "cascade" : "sweep",
    name: params.get("mode") === "cascade" ? "Cascade" : "Sweep",
    policy: policy ?? catalog.defaults.policy,
  }));
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const set = (changes: Partial<RunConfig>) => setConfig((c) => ({ ...c, ...changes }));
  const settled = useDebounced(config, 300);

  useEffect(() => {
    let current = true;
    post<Estimate>("/api/runs/check", settled)
      .then((e) => { if (current) { setEstimate(e); setProblem(null); } })
      .catch((e: ApiError) => { if (current) { setEstimate(null); setProblem(e.message); } });
    return () => { current = false; };
  }, [settled]);

  const targets = useMemo(() => new Set(config.targets), [config.targets]);

  async function launch() {
    setSending(true);
    try {
      const run = await post<Run>("/api/runs", config);
      toast.success("Sent to Kaggle", { description: "It waits in Queued until Kaggle gives it a GPU." });
      router.push(`/runs/${run.id}`);
    } catch (e) {
      toast.error("Kaggle refused the run", { description: (e as Error).message });
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="max-w-3xl space-y-1">
        <h2 className="text-xl font-semibold tracking-tight"><Named name="New run of tiers 2 and 3" className="gap-1.5" /></h2>
        <p className="text-sm text-pretty text-muted-foreground">
          The dashboard picks whole pairs (vulnerable and fixed), spread evenly over the weaknesses, renders every prompt, and sends them to a private Kaggle notebook with two T4s.
        </p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Section title="What to test">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Name" help="Shown in the run list.">
                <Input value={config.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} className="h-8" />
              </Field>
              <Field label="Mode" help="Sweep: every tier answers about every sample, so any policy can be replayed later (the research setting). Cascade: only what the current policy escalates (the deployment setting, cheaper).">
                <div className="flex gap-1">
                  <Toggle name="Sweep" topic="mode-sweep" on={config.mode === "sweep"} onClick={() => set({ mode: "sweep" })} />
                  <Toggle name="Cascade" topic="mode-cascade" on={config.mode === "cascade"} onClick={() => set({ mode: "cascade", policy: policy ?? catalog.defaults.policy })} />
                </div>
              </Field>
              <Field label="Datasets" help="Where the pairs come from.">
                <div className="flex gap-1">
                  {catalog.sources.map((s) => (
                    <Toggle key={s.id} name={sourceName(s.id)} topic={`source-${s.id}`} on={config.sources.includes(s.id)} onClick={() => {
                      const next = config.sources.includes(s.id) ? config.sources.filter((x) => x !== s.id) : [...config.sources, s.id];
                      if (next.length) set({ sources: next });
                    }} />
                  ))}
                </div>
              </Field>
              <Field label="Half" help="Tune: for choosing a policy. Test: for reporting it. Both: as many pairs as possible.">
                <div className="flex gap-1">
                  {(["tune", "test", "both"] as const).map((s) => <Toggle key={s} name={s === "both" ? "Both" : s[0].toUpperCase() + s.slice(1)} topic={`half-${s}`} on={config.split === s} onClick={() => set({ split: s })} />)}
                </div>
              </Field>
              <Field label="Pairs" help="Each pair gives two samples. Pairs are taken in turn from each weakness, so small categories are not drowned out.">
                <Input type="number" min={2} max={800} value={config.max_pairs} onChange={(e) => set({ max_pairs: Math.max(2, Math.min(800, Number(e.target.value) || 2)) })} className="h-8 w-28" />
              </Field>
              <Field label="Seed" help="Which pairs are drawn. The same seed and settings give the same pairs.">
                <Input type="number" min={0} value={config.seed} onChange={(e) => set({ seed: Math.max(0, Number(e.target.value) || 0) })} className="h-8 w-28" />
              </Field>
            </div>
            <div className="mt-5">
              <Field label="Only these weaknesses" help="Leave all off to draw from every weakness, including 'other' (weaknesses without a specialist).">
                <div className="flex flex-wrap gap-1">
                  {[...catalog.categories.map((c) => c.id), "other"].map((id) => (
                    <Toggle key={id} name={categoryName(catalog.categories, id)} topic={`category-${id}`} on={targets.has(id)} onClick={() => set({ targets: targets.has(id) ? config.targets.filter((x) => x !== id) : [...config.targets, id] })} />
                  ))}
                </div>
              </Field>
            </div>
          </Section>
          <Section title="Models">
            <div className="grid gap-5 md:grid-cols-2">
              <ModelFields title="Tier 2 · specialist" topic="tier-2-model" options={catalog.tier2_models} value={config.tier2} onChange={(tier2) => set({ tier2 })}
                help="Asked once per flag, about one category, with three short lines back. Its P(yes) is read from the first answer token." />
              <ModelFields title="Tier 3 · investigator" topic="tier-3-model" options={catalog.tier3_models} value={config.tier3} onChange={(tier3) => set({ tier3 })}
                help="Reads the whole file with tier 1's hints and returns JSON for every flagged category. The 7B and 14B models are spread over both T4s." />
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-3">
              <Field label="Hints to tier 3 from score" help="Tier-1 categories at or above this score are listed in the investigator's prompt as hints.">
                <Input type="number" min={0} max={1} step={0.05} value={config.hint_floor} onChange={(e) => set({ hint_floor: Number(e.target.value) })} className="h-8 w-28" />
              </Field>
              <Field label="Code shown, characters" help="Longer files are cut at a line boundary, and the prompt says so.">
                <Input type="number" min={1000} max={20000} step={500} value={config.max_code_chars} onChange={(e) => set({ max_code_chars: Number(e.target.value) })} className="h-8 w-28" />
              </Field>
              <Field label="Kaggle time limit, minutes" help="Kaggle stops the notebook after this.">
                <Input type="number" min={20} max={540} value={config.time_limit_minutes} onChange={(e) => set({ time_limit_minutes: Number(e.target.value) })} className="h-8 w-28" />
              </Field>
            </div>
          </Section>
          {config.mode === "cascade" && (
            <Section title="Policy" description="From the cascade designer. Only the specialist calls tier 1 flags, and only the investigations the specialists escalate, are made.">
              <p className="text-sm">{describePolicy(config.policy)}{config.policy.always_tier2.length ? ` · always to tier 2: ${config.policy.always_tier2.map((c) => categoryName(catalog.categories, c)).join(", ")}` : ""}</p>
              <WithInfo inline name="Change it in the designer" className="mt-3 w-fit"><Button size="sm" variant="outline" render={<Link href="/cascade" />}>Change it in the designer</Button></WithInfo>
            </Section>
          )}
        </div>
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Section title="Estimate" description={estimate?.note}>
            {problem ? <p className="text-sm text-missed">{problem}</p> : !estimate ? <Skeleton className="h-40" /> : (
              <div className="space-y-3 text-sm">
                <p>{number(estimate.samples)} samples · {number(estimate.t2_items)} specialist questions · {number(estimate.t3_items)} investigations{config.mode === "cascade" ? " at most" : ""}</p>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs">
                  {Object.entries(estimate.minutes).map(([k, v]) => (
                    <div key={k} className={cn("contents", k === "total" && "font-semibold")}><dt><Named name={k[0].toUpperCase() + k.slice(1)} topic={topicId(`estimate ${k.replace(" (at most)", "")}`)} /></dt><dd className="text-right tabular-nums">{v} min</dd></div>
                  ))}
                </dl>
                <p className="text-xs text-muted-foreground">Plus the wait for a GPU: between 20 minutes and 6 hours on 14–15 December 2026.</p>
              </div>
            )}
          </Section>
          <WithInfo inline on name="Send to Kaggle"><Button className="w-full" disabled={!catalog.kaggle || sending || Boolean(problem)} onClick={launch}><Play /> {sending ? "Sending…" : "Send to Kaggle"}</Button></WithInfo>
          {!catalog.kaggle && <p className="text-xs text-pretty text-muted-foreground">Started without a Kaggle token. Restart with <code className="rounded bg-muted px-1">KAGGLE_API_TOKEN=your-token ./start.sh</code> to send runs.</p>}
        </aside>
      </div>
    </div>
  );
}

function ModelFields({ title, topic, options, value, onChange, help }: {
  title: string; topic: string; options: ModelOption[]; value: TierModel; onChange: (value: TierModel) => void; help: string;
}) {
  const chosen = options.find((o) => o.id === value.model);
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <Field label={title} help={help} topic={topic}>
        <Select value={value.model} onValueChange={(model) => model && onChange({ ...value, model: String(model) })}>
          <SelectTrigger className="h-8 w-full bg-background text-sm" aria-label={title}><SelectValue>{chosen?.label ?? value.model}</SelectValue></SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>{options.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      {chosen?.note && <p className="text-xs text-muted-foreground">{chosen.note}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Batch" help="Prompts answered together. Larger is faster until the GPU runs out of memory.">
          <Input type="number" min={1} max={64} value={value.batch_size} onChange={(e) => onChange({ ...value, batch_size: Number(e.target.value) })} className="h-8" />
        </Field>
        <Field label="Max new tokens" help="Longest answer allowed.">
          <Input type="number" min={8} max={2048} value={value.max_new_tokens} onChange={(e) => onChange({ ...value, max_new_tokens: Number(e.target.value) })} className="h-8" />
        </Field>
      </div>
    </div>
  );
}
