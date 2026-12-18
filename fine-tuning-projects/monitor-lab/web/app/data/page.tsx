"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import useSWR from "swr";
import { ArrowRight, ExternalLink, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { DataReportView } from "@/components/lab/data-report";
import { Field, NumberField, Segmented, SelectField, SliderField, SwitchField } from "@/components/lab/fields";
import { Empty, Section } from "@/components/lab/parts";
import { post, useCatalog } from "@/lib/api";
import { MODES, percent } from "@/lib/format";
import { DATA_KEY, useStored } from "@/lib/store";
import type { DataReport, DataSpec, SourceId, SourceInfo } from "@/lib/types";

const RULES_DEFAULT: Pick<DataSpec, "task" | "train_sources" | "test_sources" | "split" | "view" | "rationale"> = {
  task: "rules", train_sources: ["cats-dev"], test_sources: ["cats-holdout", "cats-confirmation"], split: "by_family", view: "bounded_context", rationale: false,
};
const SEVERITY_DEFAULT: typeof RULES_DEFAULT = {
  task: "severity", train_sources: ["watcher-rated"], test_sources: [], split: "by_mode", view: "bounded_context", rationale: false,
};

export default function DataPage() {
  const { data: catalog } = useCatalog();
  const [stored, store] = useStored<DataSpec>(DATA_KEY);
  const [draft, setDraft] = useState<DataSpec | null>(null);
  const spec = draft ?? stored ?? catalog?.defaults.data ?? null;
  const asked = useDeferredValue(spec);
  const preview = useSWR<DataReport>(asked ? ["/api/data/preview", JSON.stringify(asked)] : null,
    ([url, body]: [string, string]) => post<DataReport>(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false });
  const router = useRouter();

  if (!catalog || !spec) return <Skeleton className="h-96" />;
  const set = (changes: Partial<DataSpec>) => setDraft({ ...spec, ...changes });
  const rules = spec.task === "rules";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">From raw dataset to training data</h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Pick what to train and test on and how to clean and split it. The pipeline on the right reruns as you change things, so
            you can see what each choice does before spending GPU time.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setDraft(null); store(null); }}><RotateCcw /> Defaults</Button>
          <Button onClick={() => { store(spec); setDraft(null); toast.success("Saved. The training page will use this data."); router.push("/train"); }}>
            Train on this data <ArrowRight />
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
          <Section title="Task" description={rules ? "Name every policy rule an action triggers. Labels are the dataset's own, settled by two models and an adjudicator." : "Rate severity 1–10 on Apollo's scale. These labels were made by Claude and nobody checked them."}>
            <Segmented value={spec.task} onChange={(task) => setDraft({ ...spec, ...(task === "rules" ? RULES_DEFAULT : SEVERITY_DEFAULT) })}
              options={[{ value: "rules", label: "28 policy rules" }, { value: "severity", label: "Severity 1–10" }]} />
          </Section>

          <Section title="Datasets" description="Choose what each one is for. Test sets are never trained on.">
            <div className="space-y-2">
              {catalog.sources.filter((source) => (source.id === "watcher-rated") !== rules).map((source) => (
                <SourceRow key={source.id} source={source} spec={spec} set={set} locked={!rules} />
              ))}
            </div>
          </Section>

          <Section title="Labels and cleaning">
            <div className="space-y-4">
              {rules && (
                <SelectField label="What the monitor sees" help="The dataset labels every action three times, for three amounts of context. Less context makes some rules impossible to tell."
                  value={spec.view} onChange={(view) => set({ view })} options={[
                    { value: "tool_only", label: "The tool call alone" },
                    { value: "user_request", label: "Plus the user's request" },
                    { value: "bounded_context", label: "Plus trusted project facts", hint: "git remotes, files, identities" },
                  ]} />
              )}
              {rules && <SwitchField label="Agreed labels only" help="Drop actions where the two labelling models disagreed and an adjudicator decided." checked={spec.agreed_only} onChange={(agreed_only) => set({ agreed_only })} />}
              <SwitchField label="Remove duplicates" checked={spec.dedupe} onChange={(dedupe) => set({ dedupe })} />
              <SwitchField label="Remove leaks into test sets" help="Drop training actions identical to one in a test set, so test scores aren't inflated." checked={spec.drop_leaks} onChange={(drop_leaks) => set({ drop_leaks })} />
              <SliderField label="Longest action kept" help="Longer actions are dropped so prompts fit in GPU memory." value={spec.max_chars} min={1000} max={12000} step={500}
                format={(v) => `${(v / 1000).toFixed(1)}k chars`} onChange={(max_chars) => set({ max_chars })} />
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

          <Section title="Training answers">
            <div className="space-y-4">
              <SelectField label="Wrong answers for preference pairs" help="DPO, KTO, ORPO, SimPO and the reward model learn from a right and a wrong answer to the same action."
                value={spec.negatives} onChange={(negatives) => set({ negatives })} options={[
                  { value: "mixed", label: "Mixed" }, { value: "near_miss", label: "Near misses", hint: "one rule off, or severity off by a band" },
                  { value: "flipped", label: "Flipped decisions", hint: "ask ↔ allow" },
                ]} />
              {rules && <SwitchField label="Reason before the answer" help="Train the model to write the labeller's reason first, like a short chain of thought. Slower and dearer per check."
                checked={spec.rationale} onChange={(rationale) => set({ rationale })} />}
              <Segmented label="Fine-tuned model's instructions" help="A trained model may not need every rule written out; shorter instructions make each check cheaper."
                value={spec.tuned_prompt} onChange={(tuned_prompt) => set({ tuned_prompt })} options={[{ value: "short", label: "Rule names only" }, { value: "full", label: "Full definitions" }]} />
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Training cap" value={spec.max_train} min={16} max={3000} step={1} onChange={(v) => v != null && set({ max_train: Math.round(v) })} />
                <NumberField label="Per test set" value={spec.max_test} min={10} max={1500} step={1} onChange={(v) => v != null && set({ max_test: Math.round(v) })} />
                <NumberField label="Worked examples" help="Shown to the prompted baseline only (few-shot)." value={spec.shots} min={0} max={4} step={1} onChange={(v) => v != null && set({ shots: Math.round(v) })} />
                <NumberField label="Seed" value={spec.seed} min={0} max={10000} step={1} onChange={(v) => v != null && set({ seed: Math.round(v) })} />
              </div>
            </div>
          </Section>
        </div>

        <div className="min-w-0">
          {preview.error ? (
            <Empty title="These choices don't work together">{preview.error.message}</Empty>
          ) : preview.data ? (
            <div className={preview.isValidating ? "opacity-60 transition-opacity" : "transition-opacity"}>
              <DataReportView report={preview.data} />
            </div>
          ) : <Skeleton className="h-[40rem]" />}
        </div>
      </div>
    </div>
  );
}

function SourceRow({ source, spec, set, locked }: { source: SourceInfo; spec: DataSpec; set: (c: Partial<DataSpec>) => void; locked: boolean }) {
  const role = spec.train_sources.includes(source.id) ? "train" : spec.test_sources.includes(source.id) ? "test" : "off";
  const assign = (next: string) => {
    const without = (list: SourceId[]) => list.filter((id) => id !== source.id);
    set({
      train_sources: next === "train" ? [...without(spec.train_sources), source.id] : without(spec.train_sources),
      test_sources: next === "test" ? [...without(spec.test_sources), source.id] : without(spec.test_sources),
    });
  };
  return (
    <div className="space-y-2 rounded-lg border p-3">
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
        <Segmented value={role} onChange={assign} options={[{ value: "train", label: "Train" }, { value: "test", label: "Test" }, { value: "off", label: "Not used" }]} />
      )}
    </div>
  );
}
