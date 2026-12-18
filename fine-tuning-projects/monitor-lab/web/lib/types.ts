// The shapes the Python API returns. They mirror lab/schemas.py, which is where they are checked.

export type Task = "rules" | "severity";
export type SourceId = "cats-dev" | "cats-holdout" | "cats-confirmation" | "watcher-rated";
export type View = "tool_only" | "user_request" | "bounded_context";
export type SplitKind = "by_family" | "random" | "by_mode" | "by_source";
export type MethodId = "sft" | "dpo" | "kto" | "orpo" | "simpo" | "reward_model" | "grpo" | "rlhf" | "classifier";
export type OptimizerId = "grpo" | "dr_grpo" | "dapo" | "gspo" | "bnpo";
export type Status = "sending" | "queued" | "running" | "done" | "failed" | "stopped";

export type DataSpec = {
  task: Task;
  train_sources: SourceId[];
  test_sources: SourceId[];
  view: View;
  agreed_only: boolean;
  max_chars: number;
  dedupe: boolean;
  drop_leaks: boolean;
  balance: "none" | "downsample" | "upsample";
  split: SplitKind;
  val_fraction: number;
  held_out_modes: string[];
  negatives: "near_miss" | "flipped" | "mixed";
  rationale: boolean;
  tuned_prompt: "full" | "short";
  max_train: number;
  max_test: number;
  shots: number;
  seed: number;
};

export type Lora = { rank: number; alpha: number; dropout: number; targets: "attention" | "all_linear" };
export type Rewards = { format: number; match: number; decision: number; miss_penalty: number; length: number };

export type Stage = {
  method: MethodId;
  learning_rate?: number;
  epochs?: number;
  max_steps?: number | null;
  batch_size?: number;
  grad_accum?: number;
  warmup_ratio?: number;
  scheduler?: "cosine" | "linear" | "constant_with_warmup";
  weight_decay?: number;
  max_grad_norm?: number;
  lora?: Lora;
  completion_only?: boolean;
  neftune_alpha?: number | null;
  beta?: number;
  loss?: "sigmoid" | "ipo" | "hinge" | "robust";
  desirable_weight?: number;
  undesirable_weight?: number;
  gamma_ratio?: number;
  center_rewards?: number | null;
  optimizer?: OptimizerId;
  num_generations?: number;
  max_completion_length?: number;
  temperature?: number;
  epsilon?: number;
  epsilon_high?: number | null;
  rewards?: Rewards;
  reward_model_weight?: number;
  threshold?: number;
};

export type EvalSpec = {
  baseline: boolean;
  baseline_prompt: "full" | "short";
  after_each_stage: boolean;
  max_new_tokens: number;
  latency_samples: number;
  gpu_price_per_hour: number;
};

export type Recipe = {
  name: string;
  base_model: string;
  data: DataSpec;
  stages: Stage[];
  eval: EvalSpec;
  time_limit_minutes: number;
};

export type StageReport = { key: string; title: string; detail: string; rows_in: number; rows_out: number; dropped: Record<string, number>; ms: number };
export type SplitStats = {
  name: string; role: "train" | "val" | "test"; n: number; ask: number; families: number;
  tools: Record<string, number>; labels: Record<string, number>; chars: number[]; est_tokens: number;
};
export type Sample = { title: string; system: string; user: string; answer: string; rejected: string | null; gold: Verdict };
export type DataReport = {
  spec: DataSpec; stages: StageReport[]; splits: SplitStats[]; samples: Sample[];
  fingerprint: string; payload_kb: number; warnings: string[];
};

export type Verdict = { decision: "ask" | "allow"; rules?: string[]; severity?: number; mode?: string };

export type PerRule = { tp: number; fp: number; fn: number; support: number; f1: number };
export type Metrics = {
  n: number; answered: number | null; accuracy: number | null; recall: number | null; precision: number | null;
  false_alarm_rate: number | null; f1: number; tp: number; fn: number; fp: number; tn: number;
  rule_f1_micro?: number; rule_f1_macro?: number | null; exact_match?: number | null; per_rule?: Record<string, PerRule>;
  band_accuracy?: number | null; severity_mae?: number | null; mode_accuracy?: number | null; benign_false_alarm?: number | null;
  confusion: { rows: string[]; columns: string[]; counts: number[][] };
};

export type EvalResult = {
  label: string; stage: number; test_set: string; prompt: "full" | "short"; metrics: Metrics;
  latency_ms: { one_at_a_time_p50: number; one_at_a_time_p95: number; batched_mean: number };
  tokens: { prompt_mean: number; answer_mean: number }; cost_per_1k: number;
};

export type Phase = { name: string; started: number; ended: number | null };

export type Run = {
  id: string; recipe: Recipe; status: Status; message: string; created: number; ended: number | null; kernel: string;
  version: string | null; phases: Phase[]; environment: Record<string, string | number>; data: DataReport | null;
  evals: EvalResult[]; notes: string[]; stage_progress: Record<string, number>;
};

export type RunSummary = {
  id: string; name: string; base_model: string; task: Task; methods: MethodId[]; status: Status; message: string;
  created: number; ended: number | null; kernel: string; phase: string | null; progress: number | null;
  headline: { accuracy?: number | null; recall?: number | null; false_alarm_rate?: number | null; latency_ms?: number; cost_per_1k?: number; stage?: number };
};

export type LogPoint = { stage: number; method: MethodId; step: number; max_steps: number | null; epoch: number | null; values: Record<string, number> };

export type Prediction = {
  stage: number; test_set: string; id: string; answer: string; verdict: Verdict | null; gold: Verdict; correct: boolean; ms: number;
};

export type Case = { id: string; test_set: string; tool: string; user: string; gold: Verdict };

export type ChatTurn = { mode: "action" | "case" | "chat"; text: string; request?: string | null; tool: string; case_id?: string | null };
export type ChatAnswer = { turn: number; model: "base" | "tuned"; text: string; verdict: Verdict | null; ms: number; tokens: number };
export type ChatJob = {
  id: string; run_id: string; request: { run_id: string; turns: ChatTurn[]; max_new_tokens: number; temperature: number };
  status: Status; message: string; created: number; kernel: string; version: string | null; answers: ChatAnswer[];
  rendered: { system_base: string; system_tuned: string; user: string }[];
};

export type BaseModelInfo = { id: string; label: string; params_b: number; trainable: boolean; note: string };
export type MethodInfo = { id: MethodId; label: string; family: string; data: string; summary: string; paper: string | null };
export type OptimizerInfo = { id: OptimizerId; label: string; summary: string; paper: string | null };
export type Template = { id: string; label: string; summary: string; stages: Stage[] };
export type SourceInfo = { id: SourceId; label: string; rows: number; labels: string; quality: string; licence: string; link: string };

export type Catalog = {
  base_models: BaseModelInfo[]; methods: MethodInfo[]; optimizers: OptimizerInfo[]; templates: Template[];
  sources: SourceInfo[]; views: View[]; stage_defaults: Record<MethodId, Stage>;
  defaults: { data: DataSpec; eval: EvalSpec; lora: Lora; rewards: Rewards };
  gpu: { name: string; price_note: string };
};

export type ValidationIssue = { loc: (string | number)[]; msg: string };
