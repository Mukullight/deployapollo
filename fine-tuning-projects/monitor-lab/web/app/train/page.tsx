"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import useSWR from "swr";
import { cn } from "cn";
import { ArrowRight, Braces, Cpu, Plus, Rocket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NumberField, Segmented, SliderField, SwitchField } from "@/components/lab/fields";
import { Section } from "@/components/lab/parts";
import { StageEditor } from "@/components/lab/stage-editor";
import { ApiError, post, useCatalog } from "@/lib/api";
import { METHOD, OPTIMIZER, percent, testSetName } from "@/lib/format";
import { DATA_KEY, useStored } from "@/lib/store";
import type { Catalog, DataSpec, Recipe, Run, Stage, ValidationIssue } from "@/lib/types";

function fromTemplate(catalog: Catalog, stages: Stage[]): Stage[] {
  return stages.map((stage) => ({ ...catalog.stage_defaults[stage.method], ...stage }));
}

export default function TrainPage() {
  const { data: catalog } = useCatalog();
  const [storedData] = useStored<DataSpec>(DATA_KEY);
  if (!catalog) return <Skeleton className="h-[40rem]" />;
  // Start again whenever the saved data choices change, so the recipe always uses them
  return <Builder key={JSON.stringify(storedData)} catalog={catalog} data={storedData ?? catalog.defaults.data} />;
}

function Builder({ catalog, data }: { catalog: Catalog; data: DataSpec }) {
  const router = useRouter();
  const start = catalog.templates.find((t) => t.id === "sft-rlvr")!;
  const [recipe, setRecipe] = useState<Recipe>(() => ({
    name: start.label, base_model: catalog.base_models[0].id, data, stages: fromTemplate(catalog, start.stages),
    eval: catalog.defaults.eval, time_limit_minutes: 120,
  }));
  const [template, setTemplate] = useState(start.id);
  const [launching, setLaunching] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const checked = useDeferredValue(recipe);
  const check = useSWR<{ minutes: Record<string, number> }>(["/api/recipes/check", JSON.stringify(checked)],
    ([url, body]: [string, string]) => post(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false, shouldRetryOnError: false });
  const issues: ValidationIssue[] = check.error instanceof ApiError ? check.error.issues : [];
  const stageIssues = (index: number) => issues.filter((i) => i.loc[1] === "stages" && i.loc[2] === index).map(describe);
  const otherIssues = check.error ? (issues.length ? issues.filter((i) => !(i.loc[1] === "stages" && typeof i.loc[2] === "number")).map(describe) : [check.error.message]) : [];

  const set = (changes: Partial<Recipe>) => setRecipe((r) => ({ ...r, ...changes }));
  const setStage = (index: number, stage: Stage) => set({ stages: recipe.stages.map((s, i) => (i === index ? stage : s)) });
  const move = (index: number, by: number) => {
    const stages = [...recipe.stages];
    [stages[index], stages[index + by]] = [stages[index + by], stages[index]];
    set({ stages });
  };
  const model = catalog.base_models.find((m) => m.id === recipe.base_model)!;

  async function launch() {
    setLaunching(true);
    try {
      const run = await post<Run>("/api/runs", recipe);
      toast.success("Sent to Kaggle. It waits for a free GPU, then trains.");
      router.push(`/runs/${run.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the run");
      setLaunching(false);
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">Design a post-training recipe</h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Like a frontier lab&apos;s post-training: start from an open instruct model, then chain supervised, preference and reinforcement
            stages. Each stage starts from the model the last one left, and every stage is tested on the held-out sets.
          </p>
        </div>

        <Section title="1 · Base model" description="Open models that need no sign-in. They train with LoRA adapters on one 16 GB T4.">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Base model">
            {catalog.base_models.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={recipe.base_model === m.id}
                onClick={() => set({ base_model: m.id, stages: m.trainable ? recipe.stages : [] })}
                className={cn("rounded-lg border p-3 text-left transition-colors hover:bg-muted", recipe.base_model === m.id && "border-primary bg-accent ring-1 ring-primary")}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{m.label}</span>
                  <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground"><Cpu className="size-3" />{m.params_b}B</span>
                </span>
                <span className="mt-1 block text-xs text-pretty text-muted-foreground">{m.note}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="2 · Recipe" description="Start from a template, then change, reorder or add stages."
          actions={<span className="text-xs text-muted-foreground">{recipe.stages.length} of 4 stages</span>}>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {catalog.templates.map((t) => (
                <Tooltip key={t.id}>
                  <TooltipTrigger render={<Button size="sm" variant={template === t.id ? "default" : "outline"} disabled={!model.trainable && t.stages.length > 0}
                    onClick={() => { setTemplate(t.id); set({ stages: fromTemplate(catalog, t.stages), name: t.label }); }} />}>
                    {t.label}
                  </TooltipTrigger>
                  <TooltipContent className="block max-w-xs">
                    <span className="block font-semibold">{t.stages.length ? t.stages.map((st) => METHOD[st.method]).join(" → ") : "No training"}</span>
                    {t.summary} Select to start from this recipe.
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
            <Protocol recipe={recipe} />
            {recipe.stages.map((stage, index) => (
              <StageEditor key={index} stage={stage} index={index} count={recipe.stages.length} catalog={catalog} issues={stageIssues(index)}
                onChange={(next) => { setStage(index, next); setTemplate(""); }} onMove={(by) => move(index, by)}
                onRemove={() => { set({ stages: recipe.stages.filter((_, i) => i !== index) }); setTemplate(""); }} />
            ))}
            {recipe.stages.length < 4 && model.trainable && (
              <Button variant="outline" className="w-full border-dashed" onClick={() => { set({ stages: [...recipe.stages, { ...catalog.stage_defaults.sft }] }); setTemplate(""); }}>
                <Plus /> Add a stage
              </Button>
            )}
            {!model.trainable && <p className="text-sm text-muted-foreground">{model.label} is offered as a prompted monitor only, for comparison.</p>}
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="3 · Data" description="From the data pipeline page."
            actions={<Button size="sm" variant="outline" render={<Link href="/data" />}>Change <ArrowRight /></Button>}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Task</dt><dd>{recipe.data.task === "rules" ? "Name the policy rules (28)" : "Severity 1–10 and failure mode"}</dd>
              <dt className="text-muted-foreground">Train on</dt><dd>{recipe.data.train_sources.join(", ")} (up to {recipe.data.max_train})</dd>
              <dt className="text-muted-foreground">Test on</dt>
              <dd>{recipe.data.test_sources.length ? recipe.data.test_sources.map((s) => testSetName(s.replace("cats-", ""))).join(", ") : "held-out part"} (up to {recipe.data.max_test} each)</dd>
              <dt className="text-muted-foreground">Validation</dt><dd>{percent(recipe.data.val_fraction)} · {recipe.data.split.replace("_", " ")}</dd>
              <dt className="text-muted-foreground">Fine-tuned prompt</dt><dd>{recipe.data.tuned_prompt === "short" ? "rule names only" : "full definitions"}{recipe.data.rationale ? ", reason first" : ""}</dd>
            </dl>
          </Section>
          <Section title="4 · Evaluation" description="Every model is tested on the same actions, so the numbers compare.">
            <div className="space-y-4">
              <SwitchField label="Test the untrained model too" help="The prompted baseline: the same base model, with instructions instead of training."
                checked={recipe.eval.baseline} onChange={(baseline) => set({ eval: { ...recipe.eval, baseline } })} />
              <Segmented label="Baseline's instructions" value={recipe.eval.baseline_prompt} onChange={(baseline_prompt) => set({ eval: { ...recipe.eval, baseline_prompt } })}
                options={[{ value: "full", label: "Every rule defined" }, { value: "short", label: "Rule names only" }]} />
              <SwitchField label="Test after every stage" help="Shows what each stage adds; costs a few minutes per stage." checked={recipe.eval.after_each_stage}
                onChange={(after_each_stage) => set({ eval: { ...recipe.eval, after_each_stage } })} />
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Calls timed singly" help="Checks timed one at a time, as a live monitor would run them." value={recipe.eval.latency_samples} min={0} max={64} step={1}
                  onChange={(v) => v != null && set({ eval: { ...recipe.eval, latency_samples: Math.round(v) } })} />
                <NumberField label="GPU $ per hour" help="For the cost per check. Kaggle itself is free." value={recipe.eval.gpu_price_per_hour} min={0.01} max={20} step={0.01}
                  onChange={(v) => v != null && set({ eval: { ...recipe.eval, gpu_price_per_hour: v } })} />
              </div>
              <SliderField label="Kaggle time limit" value={recipe.time_limit_minutes} min={10} max={540} step={10} format={(v) => `${v} min`}
                onChange={(time_limit_minutes) => set({ time_limit_minutes })} />
            </div>
          </Section>
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20">
        <Section title="Launch">
          <div className="space-y-4">
            <label className="block space-y-1.5 text-xs font-medium">
              Name
              <Input value={recipe.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} className="h-8" />
            </label>
            {check.data && !check.error && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium">Rough Kaggle time</p>
                <ul className="space-y-1 text-xs">
                  {Object.entries(check.data.minutes).filter(([k]) => k !== "total").map(([key, minutes]) => (
                    <li key={key} className="flex justify-between"><span className="text-muted-foreground capitalize">{key}</span><span className="font-mono tabular-nums">{minutes} min</span></li>
                  ))}
                  <li className="flex justify-between border-t pt-1 font-medium"><span>Total</span><span className="font-mono tabular-nums">~{check.data.minutes.total} min</span></li>
                </ul>
                <p className="text-[11px] text-pretty text-muted-foreground">Plus however long Kaggle takes to free a GPU. A guess from small-model timings.</p>
              </div>
            )}
            {otherIssues.length > 0 && (
              <ul className="space-y-1 rounded-md border border-missed/40 bg-missed/5 px-3 py-2 text-xs">
                {otherIssues.map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            )}
            <Button className="w-full" size="lg" disabled={launching || Boolean(check.error)} onClick={launch}>
              <Rocket /> {launching ? "Sending…" : "Train on Kaggle"}
            </Button>
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setShowJson((v) => !v)}><Braces /> {showJson ? "Hide" : "Show"} the recipe as JSON</Button>
            {showJson && <pre className="max-h-96 overflow-auto rounded-md bg-muted p-2 font-mono text-[11px]">{JSON.stringify({ ...recipe, data: "(from the data page)" }, null, 1)}</pre>}
          </div>
        </Section>
      </aside>
    </div>
  );
}

/** The recipe as a pipeline: data, each stage, and what gets tested where. */
function Protocol({ recipe }: { recipe: Recipe }) {
  const steps = [
    { title: "Data", detail: `${recipe.data.task === "rules" ? "rules" : "severity"} · ≤${recipe.data.max_train}` },
    ...(recipe.eval.baseline ? [{ title: "Test", detail: "prompted base", test: true }] : []),
    ...recipe.stages.flatMap((stage, i) => [
      { title: `${i + 1}. ${METHOD[stage.method]}`, detail: stage.optimizer && (stage.method === "grpo" || stage.method === "rlhf") ? OPTIMIZER[stage.optimizer] : stage.method === "dpo" ? `β ${stage.beta}` : `lr ${stage.learning_rate}` },
      ...((recipe.eval.after_each_stage || i === recipe.stages.length - 1) && stage.method !== "reward_model" ? [{ title: "Test", detail: `after ${i + 1}`, test: true }] : []),
    ]),
  ];
  return (
    <ol className="flex flex-wrap items-center gap-1.5 rounded-lg bg-muted/50 p-3" aria-label="Recipe order">
      {steps.map((step, i) => (
        <li key={i} className="flex items-center gap-1.5">
          {i > 0 && <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />}
          <span className={cn("rounded-md border px-2 py-1 text-xs", "test" in step ? "border-dashed bg-card" : "bg-primary text-primary-foreground")}>
            <span className="font-semibold">{step.title}</span> <span className="opacity-80">{step.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function describe(issue: ValidationIssue) {
  const field = issue.loc.filter((part) => typeof part === "string" && !["body", "stages", "sft", "dpo", "kto", "orpo", "simpo", "reward_model", "grpo", "rlhf", "classifier"].includes(part)).join(" › ");
  const message = issue.msg.replace(/^Value error, /, "");
  return field ? `${field.replaceAll("_", " ")}: ${message}` : message;
}
