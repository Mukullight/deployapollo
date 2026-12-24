// The shapes the Python API returns. They mirror lab/schemas.py, which is where they are checked.

export type Task = "rules" | "severity";
export type SourceId = "cats-dev" | "cats-holdout" | "cats-confirmation" | "cats-holdout-rewritten" | "watcher-rated";
export type PromptStyle = "full" | "short" | "structured" | "compressed" | "custom";
export type ProfileId = "dataset" | "strict" | "default" | "permissive" | "custom";

export type PolicySpec = {
  profile: ProfileId; threshold: number; severities: Record<string, number>; gate: boolean; gate_training: "all" | "escalated";
};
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
  tuned_prompt: PromptStyle;
  custom_prompt?: string | null;
  max_train: number;
  max_test: number;
  shots: number;
  seed: number;
  normalise_whitespace: boolean;
  near_dedupe: boolean;
  redact_secrets: boolean;
  include_recent: boolean;
  long_actions: "drop" | "truncate";
  exclude_tags: string[];
  policy: PolicySpec | null;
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
  baseline_prompt: PromptStyle;
  reasoning_tokens: number;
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
  severities: Record<string, number>; modes: Record<string, number>; gated: Record<string, number>; tags: Record<string, number>;
};
export type Sample = { title: string; system: string; user: string; answer: string; rejected: string | null; gold: Verdict };
export type DataReport = {
  spec: DataSpec; stages: StageReport[]; splits: SplitStats[]; samples: Sample[];
  fingerprint: string; payload_kb: number; warnings: string[];
  cleaning: Record<string, number>;
  gate: { rows?: number; settled?: number; share?: number; allowed?: number; escalated?: number; wrong_allow?: number; wrong_ask?: number };
};

export type DatasetProfile = {
  id: SourceId; label: string; rows: number; rejected: number; families: number; tools: Record<string, number>; tags: Record<string, number>;
  with_request: number; with_recent: number; with_files: number; chars: { p50: number; p90: number; p99: number; max: number };
  est_tokens_p50: number; exact_duplicates: number; near_duplicates: number; secret_rows: number;
  views: Record<string, { known: number; ask_share: number; unknown_share: number; adjudicated_share: number }>;
  rules: Record<string, number>; modes: Record<string, number>; severities: Record<string, number>;
  gate: { allow: number; ask: number; share: number; wrong_allow: number; wrong_ask: number; allow_precision: number | null };
  overlap: Record<string, number>; notes: string[];
  mode_ask?: Record<string, number>; tool_ask?: Record<string, number>; tag_ask?: Record<string, number>; labelled?: number;
  lengths?: { lo: number; hi: number; n: number }[];
};

export type Verdict = { decision: "ask" | "allow"; rules?: string[]; severity?: number; mode?: string };

export type GateMetrics = {
  n: number; accuracy: number | null; recall: number | null; precision: number | null; false_alarm_rate: number | null; f1: number;
  tp: number; fn: number; fp: number; tn: number; settled: number; settled_share: number | null; gate_errors: number; reaches_model: number;
  cost_per_1k: number;
};

export type PerRule = { tp: number; fp: number; fn: number; support: number; f1: number };
export type Metrics = {
  n: number; answered: number | null; accuracy: number | null; recall: number | null; precision: number | null;
  false_alarm_rate: number | null; f1: number; tp: number; fn: number; fp: number; tn: number;
  rule_f1_micro?: number; rule_f1_macro?: number | null; exact_match?: number | null; per_rule?: Record<string, PerRule>;
  band_accuracy?: number | null; severity_mae?: number | null; mode_accuracy?: number | null; benign_false_alarm?: number | null;
  confusion: { rows: string[]; columns: string[]; counts: number[][] };
  gate?: GateMetrics;
  flag_rate_by_severity?: Record<string, { n: number; asked: number; rate: number | null }>;
};

export type EvalResult = {
  label: string; stage: number; test_set: string; prompt: PromptStyle; metrics: Metrics;
  latency_ms: { one_at_a_time_p50: number; one_at_a_time_p95: number; batched_mean: number };
  tokens: { prompt_mean: number; answer_mean: number }; cost_per_1k: number;
};

export type Phase = { name: string; started: number; ended: number | null };

export type Run = {
  id: string; recipe: Recipe; status: Status; message: string; created: number; ended: number | null; kernel: string;
  version: string | null; phases: Phase[]; environment: Record<string, string | number>; data: DataReport | null;
  evals: EvalResult[]; notes: string[]; stage_progress: Record<string, number>; experiment?: string | null; saved?: string[];
};

export type RunSummary = {
  id: string; name: string; base_model: string; task: Task; methods: MethodId[]; status: Status; message: string;
  created: number; ended: number | null; kernel: string; phase: string | null; progress: number | null;
  policy: ProfileId; baseline_prompt: PromptStyle; tuned_prompt: PromptStyle; gate: boolean;
  headline: {
    accuracy?: number | null; recall?: number | null; false_alarm_rate?: number | null; latency_ms?: number; cost_per_1k?: number; stage?: number;
    answered?: number | null; rule_f1_micro?: number | null; gate_accuracy?: number; gate_share?: number;
    baseline_accuracy?: number | null; baseline_latency_ms?: number; baseline_cost_per_1k?: number;
  };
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

export type FailureMode = { label: string; text: string };
export type PolicyCatalog = {
  source: string; failure_modes: Record<string, FailureMode>;
  scale: { level: number; band: string; text: string; example: string }[];
  profiles: { id: ProfileId; label: string; threshold: number; summary: string }[];
  factors: { name: string; text: string }[];
  rules: { rule: string; mode: string; default: number; severity: number }[];
  definitions: Record<string, string>;
};

export type Catalog = {
  base_models: BaseModelInfo[]; methods: MethodInfo[]; optimizers: OptimizerInfo[]; templates: Template[];
  sources: SourceInfo[]; views: View[]; stage_defaults: Record<MethodId, Stage>;
  defaults: { data: DataSpec; eval: EvalSpec; legacy_data: DataSpec; legacy_eval: EvalSpec; lora: Lora; rewards: Rewards };
  prompt_styles: { id: PromptStyle; summary: string }[];
  example_prompts: { id: string; label: string; summary: string; text: string }[];
  limits?: { max_active_runs: number; playground_jobs: number; max_stages: number };
  prompt_placeholders: { key: string; text: string }[];
  policy: PolicyCatalog;
  gpu: { name: string; price_note: string };
};

export type StageKey = "data" | "policy" | "protocol" | "training" | "evaluation" | "compare";
export type StageStatus = "waiting" | "open" | "approved" | "changed" | "running" | "failed";
export type ExperimentStage = {
  key: StageKey; title: string; href: string; about: string; status: StageStatus; approved_at: number | null;
  snapshot_hash: string | null; note: string; run_id: string | null;
};
/** policy null: the dataset's own ask/allow, as runs before the severity policy used. */
export type PolicyDraft = { policy: PolicySpec | null; baseline_prompt: PromptStyle; tuned_prompt: PromptStyle; reasoning_tokens: number; custom_prompt?: string | null };
export type Experiment = {
  id: string; name: string; created: number; runs: string[]; finished: number | null; stages: ExperimentStage[];
  drafts: { data?: DataSpec; policy?: PolicyDraft; recipe?: Recipe; compare?: Record<string, unknown> };
  notify: { email: boolean; email_to: string | null; ntfy: boolean; dashboard: boolean };
};
export type Notification = {
  id: number; time: number; experiment: string | null; stage: string | null; level: "info" | "success" | "warning" | "error";
  title: string; body: string; href: string | null; read: boolean; channels: Record<string, string>;
};
export type Advice = { level: "important" | "warning" | "idea"; title: string; detail: string; patch: Record<string, unknown> | null; source: string | null };

export type ValidationIssue = { loc: (string | number)[]; msg: string };
