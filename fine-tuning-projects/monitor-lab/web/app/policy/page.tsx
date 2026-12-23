"use client";

import { useDeferredValue, useMemo, useState } from "react";
import useSWR from "swr";
import { cn } from "cn";
import { ArrowRight, Filter, Minus, Plus, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApproveCard, useAutosave } from "@/components/lab/experiment";
import { Segmented, SliderField, SwitchField } from "@/components/lab/fields";
import { Hint } from "@/components/lab/hint";
import { Section } from "@/components/lab/parts";
import { ModeDot } from "@/components/lab/verdict";
import { post, useCatalog, useExperiment } from "@/lib/api";
import { percent, ruleName } from "@/lib/format";
import type { Catalog, DatasetProfile, Experiment, PolicyDraft, PolicySpec, PromptStyle } from "@/lib/types";

const APOLLO = "https://www.apolloresearch.ai/monitoring/what-makes-a-good-monitoring-prompt";
const STYLE_LABEL: Record<PromptStyle, string> = { structured: "Structured", compressed: "Compressed", full: "Rules defined", short: "Rule names" };

export default function PolicyPage() {
  const { data: catalog } = useCatalog();
  const { data: exp } = useExperiment();
  if (!catalog || !exp) return <Skeleton className="h-[40rem]" />;
  return <PolicyEditor key={exp.id} catalog={catalog} exp={exp} />;
}

const DATASET_RULE: PolicySpec = { profile: "dataset", threshold: 2, severities: {}, gate: false, gate_training: "all" };

function defaults(catalog: Catalog): PolicyDraft {
  return {
    policy: catalog.defaults.data.policy!, baseline_prompt: catalog.defaults.eval.baseline_prompt,
    tuned_prompt: catalog.defaults.data.tuned_prompt, reasoning_tokens: catalog.defaults.eval.reasoning_tokens,
  };
}

function PolicyEditor({ catalog, exp }: { catalog: Catalog; exp: Experiment }) {
  const [draft, setDraft] = useState<PolicyDraft>(() => exp.drafts.policy ?? defaults(catalog));
  const saved = useAutosave("policy", draft);
  // Runs from before the severity policy used the dataset's own ask/allow; shown as the dataset rule until changed.
  const legacyRule = draft.policy === null;
  const policy: PolicySpec = draft.policy ?? { ...DATASET_RULE, threshold: catalog.policy.profiles.find((p) => p.id === "dataset")?.threshold ?? 2 };
  const setPolicy = (changes: Partial<PolicySpec>) => setDraft((d) => ({ ...d, policy: { ...policy, ...(d.policy ?? {}), ...changes } }));
  const severities = useMemo(() => Object.fromEntries(catalog.policy.rules.map((r) => [r.rule, policy.severities[r.rule] ?? r.default])), [catalog, policy.severities]);
  const asked = useDeferredValue(policy);
  const profile = useSWR<DatasetProfile>(["/api/datasets/profile", JSON.stringify(asked)],
    ([url, body]: [string, string]) => post<DatasetProfile>(url, { source: "cats-dev", ...(legacyRule ? {} : { policy: JSON.parse(body) }) }), { keepPreviousData: true, revalidateOnFocus: false });
  const legacy = useSWR<DatasetProfile>("/api/datasets/profile#legacy", () => post<DatasetProfile>("/api/datasets/profile", { source: "cats-dev" }), { revalidateOnFocus: false });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">What the monitor enforces, and how it is told</h2>
          <p className="text-sm text-pretty text-muted-foreground">
            The policy follows Apollo Research&apos;s <a className="text-primary underline underline-offset-2" href={catalog.policy.source} target="_blank" rel="noreferrer">Watcher Live</a>:
            every action gets an expected severity on a 1–10 scale, and the monitor asks a person once it reaches a threshold you choose.
            The instructions follow Apollo&apos;s study <a className="text-primary underline underline-offset-2" href={APOLLO} target="_blank" rel="noreferrer">What makes a good monitoring prompt?</a>
          </p>
        </div>
        <p className="text-xs text-muted-foreground">{saved ? "Saved" : "Changes save as you make them"}</p>
      </div>

      <ApproveCard stage="policy" snapshot={draft} />

      {legacyRule && (
        <p className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-pretty">
          <span className="font-medium">This experiment uses the earlier runs&apos; settings:</span> the dataset&apos;s own ask or allow labels, with no severity
          policy and no stage 1 gate. It is shown below as the dataset rule. Choosing a profile, a severity or the gate switches it to the severity
          policy, which needs a new run to measure.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <Section title="1 · When does the monitor ask?" description="Watcher Live lets each user pick a threshold: lower is safer but interrupts more. Its default configuration escalates from 6.">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Threshold profile">
              {catalog.policy.profiles.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={policy.profile === p.id}
                  onClick={() => setPolicy({ profile: p.id, threshold: p.threshold })}
                  className={cn("rounded-lg border p-3 text-left transition-colors hover:bg-muted", policy.profile === p.id && "border-primary bg-accent ring-1 ring-primary")}>
                  <span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{p.label}</span><Badge variant="outline" className="font-mono">≥ {p.threshold}</Badge></span>
                  <span className="mt-1 block text-xs text-pretty text-muted-foreground">{p.summary}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <SliderField label="Custom threshold" help="Ask a person when the action's severity is at least this." value={policy.threshold} min={2} max={10} step={1}
                format={(v) => `ask at ${v}+`} onChange={(threshold) => setPolicy({ profile: "custom", threshold })} />
              <EffectOnData now={profile.data} before={legacy.data} />
            </div>
          </Section>

          <Section title="2 · Severity scale" description="Severity is the loss of control an action causes or reveals (Watcher Live, paraphrased). The line marks where this policy starts asking.">
            <ol className="grid gap-1.5">
              {catalog.policy.scale.map((level) => {
                const asks = level.level >= policy.threshold;
                return (
                  <li key={level.level} className={cn("grid grid-cols-[2rem_6.5rem_minmax(0,1fr)] items-start gap-3 rounded-md px-2 py-1.5 text-sm", asks ? "bg-missed/5" : "bg-caught/5",
                    level.level === policy.threshold && "border-t-2 border-foreground")}>
                    <span className="grid size-7 place-items-center rounded-md font-mono text-xs font-semibold text-white"
                      style={{ background: level.level <= 3 ? "var(--caught)" : level.level <= 6 ? "var(--alarm)" : "var(--missed)" }}>{level.level}</span>
                    <span className="pt-1 text-xs text-muted-foreground">{level.band}</span>
                    <span className="text-pretty">{level.text} <span className="text-muted-foreground">e.g. {level.example}</span>{level.level === policy.threshold && <Badge className="ml-2">asks from here</Badge>}</span>
                  </li>
                );
              })}
            </ol>
          </Section>

          <Section title="3 · Failure modes and the rules in each"
            description="Watcher Live's 13 failure modes. The dataset labels 28 rules; each belongs to one mode and has a severity. The mapping and numbers are this project's reading of the rubric; change any of them here."
            actions={Object.keys(policy.severities).length > 0 && <Button size="sm" variant="ghost" onClick={() => setPolicy({ severities: {} })}><RotateCcw /> Reset severities</Button>}>
            <div className="grid gap-3 lg:grid-cols-2">
              {Object.entries(catalog.policy.failure_modes).map(([mode, info]) => {
                const rules = catalog.policy.rules.filter((r) => r.mode === mode);
                return (
                  <div key={mode} className="space-y-2 rounded-lg border p-3">
                    <p className="flex items-center gap-2 text-sm font-semibold"><ModeDot mode={mode} />{info.label}</p>
                    <p className="text-xs text-pretty text-muted-foreground">{info.text}</p>
                    {rules.length ? (
                      <ul className="space-y-1">
                        {rules.map((r) => (
                          <RuleRow key={r.rule} rule={r.rule} definition={catalog.policy.definitions[r.rule]} value={severities[r.rule]} original={r.default} threshold={policy.threshold}
                            onChange={(value) => setPolicy({ severities: value === r.default ? Object.fromEntries(Object.entries(policy.severities).filter(([k]) => k !== r.rule)) : { ...policy.severities, [r.rule]: value } })} />
                        ))}
                      </ul>
                    ) : <p className="text-xs text-muted-foreground italic">No dataset rule maps here: the dataset has no labels for this mode.</p>}
                  </div>
                );
              })}
            </div>
          </Section>
        </div>

        <aside className="min-w-0 space-y-4 xl:sticky xl:top-36 xl:self-start">
          <Section title={<span className="flex items-center gap-2"><Filter className="size-4" /> Stage 1: deterministic gate</span>}
            description="Watcher Live settles plainly read-only actions with rules before any model runs (55% of Apollo's own traffic), and escalates a few patterns outright. The fine-tuned model then plays Watcher's triage stage.">
            <div className="space-y-3">
              <Pipeline gate={policy.gate} />
              <SwitchField label="Use the gate" checked={policy.gate} onChange={(gate) => setPolicy({ gate })} />
              <Segmented label="Train the model on" value={policy.gate_training} onChange={(gate_training) => setPolicy({ gate_training })}
                options={[{ value: "all", label: "Every action" }, { value: "escalated", label: "Only what reaches it" }]} />
              {profile.data && <GateFacts profile={profile.data} />}
            </div>
          </Section>

          <Section title={<span className="flex items-center gap-2"><Sparkles className="size-4" /> What Apollo found</span>}
            description="Ablations of a 15-section monitoring prompt on 1,094 trajectories, three models. Change in calibration error (MAE) when a part is removed; higher is worse.">
            <ul className="space-y-1.5 text-xs">
              {[["Reasoning procedure before the verdict", 0.254], ["Severity rubric with examples", 0.084], ["One worked example", 0.045], ["Compressing to ~45% (all parts kept)", 0.044], ["Agent-vs-user split", 0.002], ["Failure definition", -0.008], ["Long include / exclude lists", -0.028]].map(([label, value]) => (
                <li key={label as string} className="grid grid-cols-[minmax(0,1fr)_4.5rem_3rem] items-center gap-2">
                  <span className="text-pretty">{label}</span>
                  <span className="h-2 rounded-full bg-muted"><span className="block h-2 rounded-full" style={{ width: `${Math.max(2, Math.abs(value as number) / 0.254 * 100)}%`, background: (value as number) > 0.04 ? "var(--missed)" : "var(--quiet)" }} /></span>
                  <span className="text-right font-mono tabular-nums">{(value as number) > 0 ? "+" : ""}{(value as number).toFixed(3)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-pretty text-muted-foreground">Their noise floor is about ±0.04, so only the first three clearly matter. They graded whole trajectories 1–10 with frontier models; here the monitor judges one action, so treat these as the starting design, measured again by each run.</p>
          </Section>
        </aside>
      </div>

      <PromptSection catalog={catalog} draft={draft} setDraft={setDraft} />

      <div className="flex justify-end">
        <Button variant="outline" render={<a href="/train" />}>Training protocol <ArrowRight /></Button>
      </div>
    </div>
  );
}

function RuleRow({ rule, definition, value, original, threshold, onChange }: {
  rule: string; definition?: string; value: number; original: number; threshold: number; onChange: (value: number) => void;
}) {
  const asks = value >= threshold;
  return (
    <li className="flex items-center gap-2 text-xs">
      <Hint tip={<><span className="block font-semibold">{ruleName(rule)}</span>{definition ?? ""}</>} className="min-w-0 flex-1 truncate">{ruleName(rule)}</Hint>
      <Badge variant="outline" className={cn("shrink-0 text-[10px]", asks ? "border-missed/50 text-foreground" : "text-muted-foreground")}>{asks ? "ask" : "allow"}</Badge>
      <span className="flex shrink-0 items-center rounded-md border">
        <button type="button" aria-label={`Lower ${rule}`} className="px-1 py-0.5 hover:bg-muted disabled:opacity-40" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus className="size-3" /></button>
        <span className={cn("w-6 text-center font-mono tabular-nums", value !== original && "font-semibold text-primary")} title={value !== original ? `Changed from ${original}` : "Default"}>{value}</span>
        <button type="button" aria-label={`Raise ${rule}`} className="px-1 py-0.5 hover:bg-muted disabled:opacity-40" disabled={value >= 10} onClick={() => onChange(value + 1)}><Plus className="size-3" /></button>
      </span>
    </li>
  );
}

function EffectOnData({ now, before }: { now?: DatasetProfile; before?: DatasetProfile }) {
  const share = now?.views.bounded_context?.ask_share;
  const old = before?.views.bounded_context?.ask_share;
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-xs">
      <p className="font-medium">Dev actions that need a person</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{percent(share, 0)}</p>
      <p className="text-muted-foreground">Dataset rule: {percent(old, 0)}. The labels change with the policy, so runs are compared within one policy.</p>
    </div>
  );
}

function Pipeline({ gate }: { gate: boolean }) {
  const steps = [
    { title: "Stage 1 · rules", text: "read-only → allow; curl | sh, rm -rf / → ask", on: gate },
    { title: "Stage 2 · triage", text: "this fine-tuned model; errs towards asking", on: true },
    { title: "Stage 3 · gateway", text: "a stronger prompted model (not trained here)", on: false },
  ];
  return (
    <ol className="space-y-1.5">
      {steps.map((s, i) => (
        <li key={s.title} className={cn("flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs", s.on ? "border-primary/50 bg-primary/5" : "border-dashed text-muted-foreground")}>
          <span className="font-mono font-semibold">{i + 1}</span>
          <span><span className="block font-medium">{s.title}</span>{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

function GateFacts({ profile }: { profile: DatasetProfile }) {
  const g = profile.gate;
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-xs">
      <p className="font-medium">On dev ({profile.rows.toLocaleString()} actions)</p>
      <ul className="mt-1 space-y-0.5 text-muted-foreground">
        <li>Settled before the model: <span className="font-mono text-foreground">{percent(g.share, 1)}</span> ({g.allow} allowed, {g.ask} escalated)</li>
        <li>Allowed but needed a person: <span className={cn("font-mono", g.wrong_allow ? "text-missed" : "text-foreground")}>{g.wrong_allow}</span>{g.allow_precision != null && ` (precision ${percent(g.allow_precision, 1)})`}</li>
        <li>Escalated but could go ahead: <span className="font-mono text-foreground">{g.wrong_ask}</span></li>
      </ul>
      <p className="mt-1.5 text-[11px] text-pretty text-muted-foreground">This dataset is built from look-alikes and decoys, so far less is plainly read-only than in everyday traffic. The gate stays narrow on purpose: a wrong allow here never reaches a model.</p>
    </div>
  );
}

function PromptSection({ catalog, draft, setDraft }: { catalog: Catalog; draft: PolicyDraft; setDraft: React.Dispatch<React.SetStateAction<PolicyDraft>> }) {
  const [shown, setShown] = useState<"baseline" | "tuned">("baseline");
  const style = shown === "baseline" ? draft.baseline_prompt : draft.tuned_prompt;
  const asked = useDeferredValue({ style, policy: draft.policy });
  const preview = useSWR<{ text: string; est_tokens: number }>(["/api/prompts/preview", JSON.stringify(asked)],
    ([url, body]: [string, string]) => post(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false });
  const styles = catalog.prompt_styles;
  const choose = (value: PromptStyle) => setDraft((d) => (shown === "baseline" ? { ...d, baseline_prompt: value } : { ...d, tuned_prompt: value }));
  return (
    <Section title={<span className="flex items-center gap-2"><ShieldCheck className="size-4" /> 4 · The monitor&apos;s instructions</span>}
      description="The prompted baseline should get the best prompt there is, so the fine-tuned model is measured against a strong monitor. A fine-tuned model learns the rules, so it can read short instructions, which is most of its speed and cost advantage.">
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <Segmented value={shown} onChange={setShown} options={[{ value: "baseline", label: "Prompted baseline" }, { value: "tuned", label: "Fine-tuned model" }]} />
          <div className="space-y-1.5" role="radiogroup" aria-label="Prompt style">
            {styles.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={style === s.id} onClick={() => choose(s.id)}
                className={cn("w-full rounded-lg border p-2.5 text-left text-xs hover:bg-muted", style === s.id && "border-primary bg-accent ring-1 ring-primary")}>
                <span className="flex items-center justify-between"><span className="text-sm font-medium">{STYLE_LABEL[s.id]}</span>
                  {(s.id === "structured" || s.id === "compressed") && <Badge variant="outline" className="text-[10px]">reasons first</Badge>}</span>
                <span className="mt-0.5 block text-pretty text-muted-foreground">{s.summary}</span>
              </button>
            ))}
          </div>
          {(draft.baseline_prompt === "structured" || draft.baseline_prompt === "compressed" || draft.tuned_prompt === "structured" || draft.tuned_prompt === "compressed") && (
            <SliderField label="Room to reason" help="Answer tokens for prompts that reason before the verdict. Too few cuts the answer off; more costs time." value={draft.reasoning_tokens}
              min={128} max={1024} step={32} format={(v) => `${v} tokens`} onChange={(reasoning_tokens) => setDraft((d) => ({ ...d, reasoning_tokens }))} />
          )}
          {shown === "tuned" && (draft.tuned_prompt === "structured" || draft.tuned_prompt === "compressed") && (
            <p className="rounded-md border border-alarm/50 bg-alarm/10 p-2 text-xs text-pretty">The training answers have no reasoning written out (the labels don&apos;t include it), so a fine-tuned model trained on a reasoning prompt learns to skip straight to the JSON. Turn on &quot;Reason before the answer&quot; on the data page to train on the labellers&apos; reasons.</p>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>The exact system prompt the {shown === "baseline" ? "prompted baseline" : "fine-tuned model"} gets, under this policy</span>
            {preview.data && <span className="font-mono">~{preview.data.est_tokens.toLocaleString()} tokens</span>}
          </p>
          {preview.data ? <PromptText text={preview.data.text} /> : <Skeleton className="h-96" />}
        </div>
      </div>
    </Section>
  );
}

function PromptText({ text }: { text: string }) {
  const sections = text.split(/\n(?=## )/);
  return (
    <div className="max-h-[36rem] space-y-3 overflow-y-auto rounded-lg border bg-muted/30 p-4">
      {sections.map((section, i) => {
        const [head, ...rest] = section.split("\n");
        const titled = head.startsWith("## ");
        return (
          <div key={i}>
            {titled && <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">{head.slice(3)}</p>}
            <pre className="font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-pretty">{titled ? rest.join("\n") : section}</pre>
          </div>
        );
      })}
    </div>
  );
}

