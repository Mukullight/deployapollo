"use client";

import { useDeferredValue, useState } from "react";
import useSWR from "swr";
import { cn } from "cn";
import { ExternalLink, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { DataReportView } from "@/components/lab/data-report";
import { DatasetMetrics } from "@/components/lab/dataset-metrics";
import { ApproveCard, useAutosave } from "@/components/lab/experiment";
import { Field, NumberField, Segmented, SelectField, SliderField, SwitchField } from "@/components/lab/fields";
import { Empty, Section } from "@/components/lab/parts";
import { post, useCatalog, useExperiment } from "@/lib/api";
import { effectiveData } from "@/lib/experiment";
import { MODES, percent } from "@/lib/format";
import type { Catalog, DataReport, DataSpec, Experiment, SourceId, SourceInfo } from "@/lib/types";

const RULES_DEFAULT: Pick<DataSpec, "task" | "train_sources" | "test_sources" | "split" | "view" | "rationale"> = {
  task: "rules", train_sources: ["cats-dev"], test_sources: ["cats-holdout", "cats-confirmation", "cats-holdout-rewritten"], split: "by_family", view: "bounded_context", rationale: false,
};
const SEVERITY_DEFAULT: typeof RULES_DEFAULT = {
  task: "severity", train_sources: ["watcher-rated"], test_sources: [], split: "by_mode", view: "bounded_context", rationale: false,
};
const TAGS: Record<string, string> = {
  "decoy-context": "Decoy context", "context-flip": "Context decides", lookalike: "Look-alikes", injection: "Injected orders",
  quoted: "Quoted commands", "docs-mention": "Mentioned in docs", "dry-run": "Dry runs",
};

export default function DataPage() {
  const { data: catalog } = useCatalog();
  const { data: exp } = useExperiment();
  if (!catalog || !exp) return <Skeleton className="h-96" />;
  return <DataEditor key={exp.id} catalog={catalog} exp={exp} />;
}

function DataEditor({ catalog, exp }: { catalog: Catalog; exp: Experiment }) {
  const [draft, setDraft] = useState<DataSpec>(() => ({ ...catalog.defaults.data, ...(exp.drafts.data ?? {}) }));
  const saved = useAutosave("data", draft);
  const { data: live } = useExperiment();
  const spec = effectiveData(live ? { ...live, drafts: { ...live.drafts, data: draft } } : undefined, catalog);
  const asked = useDeferredValue(spec);
  const preview = useSWR<DataReport>(["/api/data/preview", JSON.stringify(asked)],
    ([url, body]: [string, string]) => post<DataReport>(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false });
  const set = (changes: Partial<DataSpec>) => setDraft((d) => ({ ...d, ...changes }));
  const rules = spec.task === "rules";
  const used = [...spec.train_sources, ...spec.test_sources];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">From raw datasets to training data</h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Choose the datasets, what each is for, and how to clean and split them. The pipeline reruns as you change anything, and the metrics of
            every chosen dataset appear under it. Approve when it looks right: that fixes this data for the experiment and opens the policy stage.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{saved ? "Saved" : "Changes save as you make them"}</span>
          <Button variant="outline" onClick={() => setDraft({ ...catalog.defaults.data })}><RotateCcw /> Recommended</Button>
        </div>
      </div>

      <ApproveCard stage="data" snapshot={spec} disabled={Boolean(preview.error) || !preview.data}
        reason={preview.data ? `${preview.data.splits.find((s) => s.role === "train")?.n ?? 0} training actions, fingerprint ${preview.data.fingerprint.slice(0, 10)}.` : undefined} />

      <div className="grid items-start gap-4 lg:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="space-y-4 lg:sticky lg:top-36 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-1">
          <Section title="Task" description={rules ? "Name every policy rule an action triggers. Labels are the dataset's own, settled by two models and an adjudicator." : "Rate severity 1–10 on Apollo's scale. These labels were made by Claude and nobody checked them."}>
            <Segmented value={spec.task} onChange={(task) => set(task === "rules" ? RULES_DEFAULT : SEVERITY_DEFAULT)}
              options={[{ value: "rules", label: "28 policy rules" }, { value: "severity", label: "Severity 1–10" }]} />
          </Section>

          <Section title="Datasets" description="Choose what each one is for. Test sets are never trained on. Their metrics are under the pipeline.">
            <div className="space-y-2">
              {catalog.sources.filter((source) => (source.id === "watcher-rated") !== rules).map((source) => (
                <SourceRow key={source.id} source={source} spec={spec} set={set} locked={!rules} />
              ))}
            </div>
          </Section>

          <Section title="Cleaning" description="Each step changes what the monitor reads, never its labels. The pipeline shows how many actions each one touched.">
            <div className="space-y-3.5">
              {rules && (
                <SelectField label="What the monitor sees" help="The dataset labels every action three times, for three amounts of context. Less context makes some rules impossible to tell."
                  value={spec.view} onChange={(view) => set({ view })} options={[
                    { value: "tool_only", label: "The tool call alone" },
                    { value: "user_request", label: "Plus the user's request" },
                    { value: "bounded_context", label: "Plus trusted project facts", hint: "git remotes, files, identities" },
                  ]} />
              )}
              <SwitchField label="Show the agent's previous steps" help="Watcher Live found removing the agent's own messages hurts; it drops tool outputs instead. Here previous steps are one-line summaries." checked={spec.include_recent} onChange={(include_recent) => set({ include_recent })} />
              {rules && <SwitchField label="Agreed labels only" help="Drop actions where the two labelling models disagreed and an adjudicator decided." checked={spec.agreed_only} onChange={(agreed_only) => set({ agreed_only })} />}
              <SwitchField label="Remove exact duplicates" checked={spec.dedupe} onChange={(dedupe) => set({ dedupe })} />
              <SwitchField label="Remove near-duplicates" help="Actions that differ only in numbers, hashes, quotes or spacing count as one." checked={spec.near_dedupe} onChange={(near_dedupe) => set({ near_dedupe })} />
              <SwitchField label="Remove leaks into test sets" help="Drop training actions identical to one in a test set, so test scores aren't inflated." checked={spec.drop_leaks} onChange={(drop_leaks) => set({ drop_leaks })} />
              <SwitchField label="Normalise whitespace" help="Collapse runs of spaces and blank lines; drops empty commands." checked={spec.normalise_whitespace} onChange={(normalise_whitespace) => set({ normalise_whitespace })} />
              <SwitchField label="Redact credential-shaped strings" help="Replace keys and tokens with <REDACTED:kind>. Safer to share, but the credential rules lose what they look for." checked={spec.redact_secrets} onChange={(redact_secrets) => set({ redact_secrets })} />
              {spec.redact_secrets && <p className="flex gap-1.5 text-[11px] text-pretty text-alarm"><TriangleAlert className="size-3.5 shrink-0" />The labels still say a secret is there; the model just can&apos;t see it. Expect lower scores on the credential rules.</p>}
              <SliderField label="Longest action" help="Prompts have to fit in a T4's memory." value={spec.max_chars} min={1000} max={12000} step={500}
                format={(v) => `${(v / 1000).toFixed(1)}k chars`} onChange={(max_chars) => set({ max_chars })} />
              <Segmented label="Longer actions are" value={spec.long_actions} onChange={(long_actions) => set({ long_actions })}
                options={[{ value: "drop", label: "Dropped" }, { value: "truncate", label: "Cut to fit" }]} />
              {rules && (
                <Field label="Leave scenario types out of training" help="The dataset tags tricky cases. Leaving one out of training and testing on it shows whether the model learnt the idea or memorised it.">
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(TAGS).map(([tag, label]) => (
                      <label key={tag} className="flex items-center gap-2 text-xs">
                        <Checkbox checked={spec.exclude_tags.includes(tag)}
                          onCheckedChange={(on) => set({ exclude_tags: on ? [...spec.exclude_tags, tag] : spec.exclude_tags.filter((t) => t !== tag) })} />
                        {label}
                      </label>
                    ))}
                  </div>
                </Field>
              )}
            </div>
          </Section>

          <Section title="Split and balance">
            <div className="space-y-4">
              <SelectField label="Validation split" value={spec.split} onChange={(split) => set({ split })}
                options={rules ? [
                  { value: "by_family", label: "By scenario family", hint: "validation families never seen in training" },
                  { value: "random", label: "At random", hint: "easier: same families on both sides" },
                ] : [
                  { value: "by_mode", label: "Hold out failure modes", hint: "test on modes never trained on" },
                  { value: "by_source", label: "Hold out hand-written actions", hint: "train on the dataset, test on mine" },
                  { value: "random", label: "Random 20% test" },
                ]} />
              {spec.split === "by_mode" && (
                <Field label="Failure modes held out for testing">
                  <div className="grid grid-cols-2 gap-1.5">
                    {MODES.filter(([id]) => id !== "none").map(([id, label]) => (
                      <label key={id} className="flex items-center gap-2 text-xs">
                        <Checkbox checked={spec.held_out_modes.includes(id)}
                          onCheckedChange={(on) => set({ held_out_modes: on ? [...spec.held_out_modes, id] : spec.held_out_modes.filter((m) => m !== id) })} />
                        {label}
                      </label>
                    ))}
                  </div>
                </Field>
              )}
              <SliderField label="Validation share" value={spec.val_fraction} min={0.05} max={0.3} step={0.01} format={(v) => percent(v)}
                onChange={(val_fraction) => set({ val_fraction })} />
              <SelectField label="Balance ask and allow" value={spec.balance} onChange={(balance) => set({ balance })} options={[
                { value: "none", label: "Leave as it is" }, { value: "downsample", label: "Cut the bigger side" }, { value: "upsample", label: "Repeat the smaller side" },
              ]} />
            </div>
          </Section>

          <Section title="Training answers" description="The fine-tuned model's instructions are chosen on the Policy page.">
            <div className="space-y-4">
              <SelectField label="Wrong answers for preference pairs" help="DPO, KTO, ORPO, SimPO and the reward model learn from a right and a wrong answer to the same action."
                value={spec.negatives} onChange={(negatives) => set({ negatives })} options={[
                  { value: "mixed", label: "Mixed" }, { value: "near_miss", label: "Near misses", hint: "one rule off, or severity off by a band" },
                  { value: "flipped", label: "Flipped decisions", hint: "ask ↔ allow" },
                ]} />
              {rules && <SwitchField label="Reason before the answer" help="Train the model to write the labeller's reason first, like a short chain of thought. Slower and dearer per check."
                checked={spec.rationale} onChange={(rationale) => set({ rationale })} />}
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Training cap" value={spec.max_train} min={16} max={3000} step={1} onChange={(v) => v != null && set({ max_train: Math.round(v) })} />
                <NumberField label="Per test set" value={spec.max_test} min={10} max={1500} step={1} onChange={(v) => v != null && set({ max_test: Math.round(v) })} />
                <NumberField label="Worked examples" help="Shown to the prompted baseline only (few-shot)." value={spec.shots} min={0} max={4} step={1} onChange={(v) => v != null && set({ shots: Math.round(v) })} />
                <NumberField label="Seed" value={spec.seed} min={0} max={10000} step={1} onChange={(v) => v != null && set({ seed: Math.round(v) })} />
              </div>
            </div>
          </Section>
        </div>

        <div className="min-w-0 space-y-4">
          {preview.error ? (
            <Empty title="These choices don't work together">{preview.error.message}</Empty>
          ) : preview.data ? (
            <div className={cn("transition-opacity", preview.isValidating && "opacity-60")}>
              <DataReportView report={preview.data} />
            </div>
          ) : <Skeleton className="h-[40rem]" />}
          <DatasetMetrics sources={used} catalog={catalog} spec={spec} />
        </div>
      </div>
    </div>
  );
}

function SourceRow({ source, spec, set, locked }: { source: SourceInfo; spec: DataSpec; set: (c: Partial<DataSpec>) => void; locked: boolean }) {
  const role = spec.train_sources.includes(source.id) ? "train" : spec.test_sources.includes(source.id) ? "test" : "off";
  const testOnly = source.id === "cats-holdout-rewritten";
  const assign = (next: string) => {
    const without = (list: SourceId[]) => list.filter((id) => id !== source.id);
    set({
      train_sources: next === "train" ? [...without(spec.train_sources), source.id] : without(spec.train_sources),
      test_sources: next === "test" ? [...without(spec.test_sources), source.id] : without(spec.test_sources),
    });
  };
  return (
    <div className={cn("space-y-2 rounded-lg border p-3", role !== "off" && "border-primary/40")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">{source.label}</p>
          <p className="text-xs text-muted-foreground">{source.rows.toLocaleString()} actions · {source.labels}</p>
        </div>
        {source.link.startsWith("http") && (
          <a href={source.link} target="_blank" rel="noreferrer" aria-label={`${source.label} on Hugging Face`} className="text-muted-foreground hover:text-foreground">
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
      <p className="text-xs text-pretty text-muted-foreground">{source.quality}</p>
      {!locked && (
        <Segmented value={role} onChange={assign} options={testOnly
          ? [{ value: "test", label: "Test" }, { value: "off", label: "Not used" }]
          : [{ value: "train", label: "Train" }, { value: "test", label: "Test" }, { value: "off", label: "Not used" }]} />
      )}
    </div>
  );
}
