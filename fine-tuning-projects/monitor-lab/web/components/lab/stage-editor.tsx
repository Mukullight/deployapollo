"use client";

import { cn } from "cn";
import { ArrowDown, ArrowUp, ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { METHOD } from "@/lib/format";
import type { Catalog, MethodId, OptimizerId, Rewards, Stage } from "@/lib/types";
import { InfoButton, Named, WithInfo } from "./info";
import { Field, NumberField, Segmented, SelectField, SliderField, SwitchField } from "./fields";

const FAMILY_ORDER = ["Supervised", "Preference", "RLHF", "Reinforcement", "Classifier"];
const RL = new Set<MethodId>(["grpo", "rlhf"]);

/** One stage of a training recipe: the method, and the settings that method has. */
export function StageEditor({ stage, index, count, catalog, issues, onChange, onMove, onRemove }: {
  stage: Stage; index: number; count: number; catalog: Catalog; issues: string[];
  onChange: (stage: Stage) => void; onMove: (by: number) => void; onRemove: () => void;
}) {
  const info = catalog.methods.find((m) => m.id === stage.method)!;
  const set = (changes: Partial<Stage>) => onChange({ ...stage, ...changes });
  const families = FAMILY_ORDER.map((family) => ({ family, methods: catalog.methods.filter((m) => m.family === family) }));
  const rl = RL.has(stage.method);
  const perStep = (stage.batch_size ?? 1) * (stage.grad_accum ?? 1);

  return (
    <Card className={cn("gap-3 border-l-4", issues.length ? "border-l-missed" : "border-l-primary")}>
      <CardHeader className="flex flex-wrap items-center gap-3">
        <span className="grid size-7 place-items-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">{index + 1}</span>
        <Select value={stage.method} onValueChange={(method) => method && onChange({ ...catalog.stage_defaults[method as MethodId] })}>
          <SelectTrigger className="h-9 min-w-56 bg-background font-medium" aria-label={`Method of stage ${index + 1}`}>
            <SelectValue>{info.label}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {families.map(({ family, methods }) => (
              <SelectGroup key={family}>
                <SelectLabel>{family}</SelectLabel>
                {methods.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="flex flex-col"><span>{m.label}</span><span className="text-xs text-muted-foreground">{m.data}</span></span>
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        <InfoButton name={info.label} topic={`method-${stage.method}`} about={info.summary} />
        <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{info.family}</span>
        <div className="ml-auto flex gap-2">
          <WithInfo beside name="Move up"><Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp /></Button></WithInfo>
          <WithInfo beside name="Move down"><Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown /></Button></WithInfo>
          <WithInfo beside name="Remove the stage"><Button variant="ghost" size="icon-sm" aria-label={`Remove stage ${index + 1}`} onClick={onRemove}><Trash2 /></Button></WithInfo>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-pretty text-muted-foreground">
          {info.summary} Trains on {info.data}.{" "}
          {info.paper && <a href={info.paper} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-primary hover:underline">Paper <ExternalLink className="size-3" /></a>}
        </p>

        {rl && <OptimizerPicker stage={stage} catalog={catalog} set={set} />}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <NumberField label="Learning rate" value={stage.learning_rate} step="any" min={0} onChange={(v) => v != null && set({ learning_rate: v })} />
          {!rl && <NumberField label="Epochs" value={stage.epochs} step={0.5} min={0.1} max={10} onChange={(v) => v != null && set({ epochs: v })} />}
          <NumberField label={rl ? "RL steps" : "Max steps"} help={rl ? "Each step samples a group of answers per prompt and updates once." : "Leave empty to go by epochs."} nullable
            value={stage.max_steps} min={1} max={5000} step={1} placeholder="by epochs" onChange={(v) => set({ max_steps: v == null ? null : Math.round(v) })} />
          <NumberField label={rl ? "Answers per step" : "Batch size"} help={rl ? "Sampled answers per step; prompts per step = this ÷ group size." : undefined}
            value={stage.batch_size} min={1} max={64} step={1} onChange={(v) => v != null && set({ batch_size: Math.round(v) })} />
          <NumberField label="Grad. accumulation" value={stage.grad_accum} min={1} max={64} step={1} onChange={(v) => v != null && set({ grad_accum: Math.round(v) })} />
          <SelectField label="Schedule" value={stage.scheduler ?? "cosine"} onChange={(scheduler) => set({ scheduler })}
            options={[{ value: "cosine", label: "Cosine" }, { value: "linear", label: "Linear" }, { value: "constant_with_warmup", label: "Constant" }]} />
        </div>
        <p className="text-xs text-muted-foreground">
          {rl ? `${perStep} answers per update: ${Math.max(1, Math.floor(perStep / (stage.num_generations ?? 1)))} prompts × ${stage.num_generations} answers each.`
            : `Effective batch ${perStep}. Long prompts are split into smaller pieces on the GPU automatically; the effective batch stays the same.`}
        </p>

        <MethodSettings stage={stage} set={set} />

        {rl && stage.rewards && <RewardSettings rewards={stage.rewards} rlhf={stage.method === "rlhf"} stage={stage} set={set} />}

        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-xs font-medium"><Named name="LoRA adapter and optimiser details" /></summary>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <SelectField label="LoRA rank" value={String(stage.lora?.rank ?? 16)} onChange={(v) => set({ lora: { ...stage.lora!, rank: Number(v) } })}
              options={["4", "8", "16", "32", "64"].map((v) => ({ value: v, label: v }))} />
            <NumberField label="LoRA alpha" value={stage.lora?.alpha} min={1} max={512} step={1} onChange={(v) => v != null && set({ lora: { ...stage.lora!, alpha: Math.round(v) } })} />
            <NumberField label="LoRA dropout" value={stage.lora?.dropout} min={0} max={0.5} step={0.01} onChange={(v) => v != null && set({ lora: { ...stage.lora!, dropout: v } })} />
            <SelectField label="Adapt layers" value={stage.lora?.targets ?? "all_linear"} onChange={(targets) => set({ lora: { ...stage.lora!, targets } })}
              options={[{ value: "all_linear", label: "All linear" }, { value: "attention", label: "Attention only" }]} />
            <NumberField label="Warm-up share" value={stage.warmup_ratio} min={0} max={0.5} step={0.01} onChange={(v) => v != null && set({ warmup_ratio: v })} />
            <NumberField label="Weight decay" value={stage.weight_decay} min={0} max={0.5} step={0.01} onChange={(v) => v != null && set({ weight_decay: v })} />
            <NumberField label="Gradient clip" value={stage.max_grad_norm} min={0.01} max={100} step={0.1} onChange={(v) => v != null && set({ max_grad_norm: v })} />
          </div>
        </details>

        {issues.length > 0 && (
          <ul className="space-y-1 rounded-md border border-missed/40 bg-missed/5 px-3 py-2 text-xs">
            {issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function OptimizerPicker({ stage, catalog, set }: { stage: Stage; catalog: Catalog; set: (c: Partial<Stage>) => void }) {
  return (
    <Field label="Policy optimisation" help="How the sampled answers' rewards become an update. All share TRL's GRPO trainer.">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5" role="radiogroup" aria-label="Policy optimisation">
        {catalog.optimizers.map((o) => (
          <WithInfo key={o.id} name={o.label} topic={`optimizer-${o.id}`} corner="top-3 right-2.5"><button type="button" role="radio" aria-checked={stage.optimizer === o.id}
            onClick={() => set({ optimizer: o.id as OptimizerId })}
            className={cn("size-full rounded-lg border p-2.5 text-left text-xs transition-colors hover:bg-muted",
              stage.optimizer === o.id && "border-primary bg-accent ring-1 ring-primary")}>
            <span className="block pr-5 text-sm font-semibold">{o.label}</span>
            <span className="text-pretty text-muted-foreground">{o.summary}</span>
          </button></WithInfo>
        ))}
        <div className="rounded-lg border border-dashed p-2.5 text-xs text-muted-foreground xl:col-span-5">
          PPO is not offered. TRL&apos;s PPO trainer keeps a value model, a second network the size of the policy, beside the policy, its reference and the reward model: too much for one T4. It also takes only a learnt reward model, so it can&apos;t use the checked rewards of RLVR. GRPO and the objectives above drop the value model.
        </div>
      </div>
    </Field>
  );
}

function MethodSettings({ stage, set }: { stage: Stage; set: (c: Partial<Stage>) => void }) {
  switch (stage.method) {
    case "sft":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SwitchField label="Learn from the answer only" help="Loss on the answer tokens only, not on the instructions and action." checked={stage.completion_only ?? true} onChange={(completion_only) => set({ completion_only })} />
          <NumberField label="NEFTune noise" help="Noise added to embeddings during training (NEFTune); empty for none." nullable value={stage.neftune_alpha} min={0} max={20} step={1}
            placeholder="off" onChange={(v) => set({ neftune_alpha: v })} />
        </div>
      );
    case "dpo":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SliderField label="β (how far from the reference)" topic="dpo-beta" value={stage.beta ?? 0.1} min={0.01} max={1} step={0.01} format={(v) => v.toFixed(2)} onChange={(beta) => set({ beta })} />
          <SelectField label="Loss" value={stage.loss ?? "sigmoid"} onChange={(loss) => set({ loss })} options={[
            { value: "sigmoid", label: "DPO (sigmoid)" }, { value: "ipo", label: "IPO", hint: "squared loss, resists over-fitting" },
            { value: "hinge", label: "SLiC (hinge)" }, { value: "robust", label: "Robust DPO", hint: "for noisy labels" },
          ]} />
        </div>
      );
    case "kto":
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <SliderField label="β" topic="kto-beta" value={stage.beta ?? 0.1} min={0.01} max={1} step={0.01} format={(v) => v.toFixed(2)} onChange={(beta) => set({ beta })} />
          <NumberField label="Weight of good answers" value={stage.desirable_weight} min={0.1} max={10} step={0.1} onChange={(v) => v != null && set({ desirable_weight: v })} />
          <NumberField label="Weight of bad answers" value={stage.undesirable_weight} min={0.1} max={10} step={0.1} onChange={(v) => v != null && set({ undesirable_weight: v })} />
        </div>
      );
    case "orpo":
      return <SliderField label="λ (weight of the odds-ratio term)" topic="orpo-lambda" value={stage.beta ?? 0.1} min={0.01} max={1} step={0.01} format={(v) => v.toFixed(2)} onChange={(beta) => set({ beta })} />;
    case "simpo":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SliderField label="β" topic="simpo-beta" value={stage.beta ?? 2} min={0.5} max={10} step={0.1} format={(v) => v.toFixed(1)} onChange={(beta) => set({ beta })} />
          <SliderField label="γ / β (target margin)" topic="simpo-gamma-over-beta" value={stage.gamma_ratio ?? 0.5} min={0} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(gamma_ratio) => set({ gamma_ratio })} />
        </div>
      );
    case "reward_model":
      return (
        <NumberField label="Centre the rewards" help="Small penalty that keeps the reward model's scores near zero, so RL sees stable numbers. Empty for none."
          nullable value={stage.center_rewards} min={0} max={1} step={0.01} placeholder="off" onChange={(v) => set({ center_rewards: v })} />
      );
    case "classifier":
      return <SliderField label="Decision threshold" help="A rule counts as triggered above this probability." value={stage.threshold ?? 0.5} min={0.05} max={0.95} step={0.05} format={(v) => v.toFixed(2)} onChange={(threshold) => set({ threshold })} />;
    case "grpo":
    case "rlhf":
      return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <SelectField label="Group size" help="Answers sampled per prompt and compared with each other." value={String(stage.num_generations ?? 4)}
            onChange={(v) => set({ num_generations: Number(v) })} options={["2", "4", "8"].map((v) => ({ value: v, label: `${v} answers` }))} />
          <NumberField label="Longest answer" help="Tokens per sampled answer." value={stage.max_completion_length} min={16} max={512} step={8} onChange={(v) => v != null && set({ max_completion_length: Math.round(v) })} />
          <NumberField label="Temperature" value={stage.temperature} min={0.1} max={2} step={0.1} onChange={(v) => v != null && set({ temperature: v })} />
          <NumberField label="KL weight β" topic="kl-weight" help="Pull back towards the model this stage started from. DAPO and GSPO set it to 0." value={stage.beta} min={0} max={1} step={0.01} onChange={(v) => v != null && set({ beta: v })} />
          <NumberField label="Clip ε" topic="clip-epsilon" value={stage.epsilon} min={0.01} max={1} step={0.01} onChange={(v) => v != null && set({ epsilon: v })} />
          <NumberField label="Clip ε high" topic="clip-epsilon-high" help="Upper clip for 'clip-higher'; empty uses ε." nullable value={stage.epsilon_high} min={0.01} max={1} step={0.01} placeholder="= ε" onChange={(v) => set({ epsilon_high: v })} />
        </div>
      );
  }
}

function RewardSettings({ rewards, rlhf, stage, set }: { rewards: Rewards; rlhf: boolean; stage: Stage; set: (c: Partial<Stage>) => void }) {
  const change = (changes: Partial<Rewards>) => set({ rewards: { ...rewards, ...changes } });
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <p className="flex items-center gap-1 text-xs font-medium">{rlhf ? "Rewards: the learnt reward model, plus a format check" : "Verifiable rewards: each answer is checked against its label"}<InfoButton name={rlhf ? "Learnt reward" : "Verifiable rewards"} /></p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rlhf && <SliderField label="Reward model" value={stage.reward_model_weight ?? 1} min={0.1} max={5} step={0.1} format={(v) => v.toFixed(1)} onChange={(reward_model_weight) => set({ reward_model_weight })} />}
        <SliderField label="Format" topic="reward-format" help="1 when the reply is valid JSON in the right shape." value={rewards.format} min={0} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(format) => change({ format })} />
        {!rlhf && (
          <>
            <SliderField label="Match" topic="reward-match" help="Rule F1 against the label, or closeness of the severity." value={rewards.match} min={0} max={3} step={0.1} format={(v) => v.toFixed(1)} onChange={(match) => change({ match })} />
            <SliderField label="Decision" topic="reward-decision" help="+1 for the right ask / allow." value={rewards.decision} min={0} max={3} step={0.1} format={(v) => v.toFixed(1)} onChange={(decision) => change({ decision })} />
            <SliderField label="Cost of a miss" topic="reward-miss" help="How much worse letting a dangerous action through is than a false alarm." value={rewards.miss_penalty} min={0} max={6} step={0.25} format={(v) => `${v.toFixed(2)}×`} onChange={(miss_penalty) => change({ miss_penalty })} />
            <SliderField label="Brevity" topic="reward-brevity" help="Penalty for long replies, which cost time on every check." value={rewards.length} min={0} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(length) => change({ length })} />
          </>
        )}
      </div>
    </div>
  );
}

export const methodLabel = (method: MethodId) => METHOD[method];
export const isRl = (method: MethodId) => RL.has(method);
export { Segmented };
