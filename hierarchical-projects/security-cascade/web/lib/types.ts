// The shapes the Python API (cascade/) sends. Kept by hand in step with cascade/schemas.py.

export type Status = "sending" | "queued" | "running" | "done" | "failed" | "stopped";
export type Split = "tune" | "test" | "both";

export interface Category {
  id: string;
  name: string;
  short: string;
  cwes: string[];
  owasp: string;
  severity: number;
  languages: string[];
  summary: string;
  why_agents: string;
  look_for: string;
  not_if: string;
  example_bad: string;
  example_good: string;
}

export interface SignalSpec { pattern: string; weight: number; note: string; languages: string[] }
export interface ModelOption { id: string; label: string; params_b: number; quantize: string | null; gpus: number; seconds_per_item: number; note: string }
export interface SourceInfo { id: string; name: string; url: string; file: string; revision: string; sha256: string; license: string; labels: string; note: string }

export interface Policy {
  t1_threshold: number;
  t1_overrides: Record<string, number>;
  always_tier2: string[];
  use_t2: boolean;
  t2_dismiss: number;
  t2_alert: number;
  use_t3: boolean;
  t3_threshold: number;
  t3_new_findings: boolean;
  unresolved: "alert" | "dismiss";
}

export interface TierModel { model: string; max_new_tokens: number; batch_size: number }

export interface RunConfig {
  name: string;
  sources: string[];
  split: Split;
  max_pairs: number;
  targets: string[];
  mode: "sweep" | "cascade";
  policy: Policy;
  tier2: TierModel;
  tier3: TierModel;
  hint_floor: number;
  max_code_chars: number;
  seed: number;
  time_limit_minutes: number;
}

export interface Catalog {
  categories: Category[];
  tier2_models: ModelOption[];
  tier3_models: ModelOption[];
  monitors: Record<string, { signals: SignalSpec[]; mitigations: SignalSpec[] }>;
  sources: SourceInfo[];
  defaults: { policy: Policy; run: RunConfig };
  gpu_price_per_hour: number;
  kaggle: boolean;
  other: string;
}

export interface MonitorRow { category: string; vulnerable: number; caught: number | null; fixed_flagged: number | null; secure_flagged: number | null; fixed: number }

export interface DataSummary {
  sources: SourceInfo[];
  per_source: Record<string, Record<string, number>>;
  per_target: Record<string, Record<string, number>>;
  per_language: Record<string, Record<string, number>>;
  monitors: MonitorRow[];
  threshold: number;
  tier1_micros: { p50?: number; p95?: number; mean?: number };
  detector_version: string;
  other: string;
}

export interface SampleRow {
  id: string; source: string; language: string; version: "vulnerable" | "secure"; vulnerable: boolean; target: string;
  cwe: string; cwe_name: string; split: "tune" | "test"; lines: number; flags: string[]; top: number;
}

export interface Hit { line: number; text: string; note: string; weight: number }
export interface Tier1 { scores: Record<string, number>; hits: Record<string, Hit[]>; mitigations: Record<string, string[]>; micros: number }

export interface Tier2Answer { p: number; verdict: string | null; line: number | null; reason: string; usable: boolean; seconds: number; answer: string }
export interface Assessment { likelihood: number; severity: number | null; lines: number[]; explanation: string; fix: string }
export interface Tier3Answer { assessments: Record<string, Assessment>; summary: string; usable: boolean; seconds: number; answer: string }

export interface SampleDetail {
  id: string; source: string; pair: string; version: "vulnerable" | "secure"; vulnerable: boolean; language: string;
  cwe: string; cwe_name: string; target: string; task: string; code: string; split: string; renamed: string[];
  tier1: Tier1; partner: string | null; answers: { t2: Record<string, Tier2Answer>; t3: Tier3Answer | null } | null;
}

export interface Metrics {
  n: number; vulnerable: number; secure: number;
  recall: number | null; category_recall: number | null; false_alarm_rate: number | null; precision: number | null;
  f1: number | null; pair_accuracy: number | null; reach_t2: number | null; reach_t3: number | null;
  t2_calls_per_sample: number | null; gpu_seconds_per_sample: number | null; cost_per_1k: number | null;
  t1_micros_per_sample: number | null; missing_t2: number; missing_t3: number;
}

export interface CategoryResult {
  category: string; vulnerable: number; t1_flagged: number | null; caught: number | null; caught_any: number | null;
  secure_flagged: number | null; false_alerts: number; secure: number;
  decided_by: { unresolved: number; tier2: number; tier3: number };
}

export interface Simulation {
  coverage: { t2_pairs: number; t2_applicable: number; t2_share: number | null; t3_samples: number; t3_share: number | null; has_t2: boolean; has_t3: boolean };
  applied: { use_t2: boolean; use_t3: boolean };
  metrics: Metrics;
  by_split: Partial<Record<"tune" | "test", Metrics>>;
  funnel: { stage: string; vulnerable: number; secure: number }[];
  t2: Record<"alert" | "escalate" | "dismiss", { vulnerable: number; secure: number }> | null;
  categories: CategoryResult[];
  baselines: { id: "t1" | "t2" | "t3"; label: string; metrics: Metrics }[];
  flags_per_sample: number;
}

export interface FrontierPoint {
  family: string; policy: Policy; recall: number | null; false_alarm_rate: number | null;
  gpu_seconds_per_sample: number | null; cost_per_1k: number | null; f1: number | null; category_recall: number | null;
  pareto: boolean;
}

export interface Phase { name: string; started: number; ended: number | null }

export interface Run {
  id: string; config: RunConfig; status: Status; message: string; created: number; ended: number | null; kernel: string;
  version: string | null; detector_version: string; phases: Phase[]; notes: string[]; environment: Record<string, unknown>;
  progress: Record<string, number>; counts: Record<string, number>;
}

export interface RunSummary {
  id: string; name: string; mode: "sweep" | "cascade"; status: Status; message: string; created: number; ended: number | null;
  kernel: string; phase: string | null; progress: Record<string, number>; counts: Record<string, number>;
  tier2_model: string; tier3_model: string;
}

export interface TraceRow {
  id: string; source: string; language: string; version: string; vulnerable: boolean; target: string; cwe: string;
  split: string; s1: Record<string, number>; p2: Record<string, number>; p3: Record<string, number> | null; t3_usable: boolean | null;
}

export interface Estimate { minutes: Record<string, number>; samples: number; t2_items: number; t3_items: number; note: string }

export interface Inspection extends Tier1 { language: string; to_tier2: string[]; not_applicable: string[] }

export interface ValidationIssue { loc: (string | number)[]; msg: string }

// ------------------------------------------------------------------ tier 1 in depth, the alert queue (cascade/insights.py)

export type Rate = number | null;

export interface CategoryCurve {
  vulnerable: number; fixed: number; secure: number;
  caught: Rate[]; fixed_flagged: Rate[]; secure_flagged: Rate[]; other_flagged: Rate[];
  /** The threshold that best tells its weakness from the fix on the chosen samples, or null when none does */
  suggested: number | null;
}

export interface Curves {
  thresholds: number[];
  categories: Record<string, CategoryCurve>;
  overall: { vulnerable: number; secure: number; caught: Rate[]; false_alarms: Rate[] };
}

export type SignalGroup = "target" | "fixes" | "other_vulnerable" | "secure";

export interface SignalStat {
  key: string; kind: "signal" | "mitigation"; index: number; note: string; weight: number; languages: string[]; pattern: string;
  counts: Record<SignalGroup, number>; rates: Record<SignalGroup, Rate>; lift: number | null;
}

export interface SignalStats { category: string; sizes: Record<SignalGroup, number>; rows: SignalStat[] }

export interface ConfusionCell { n: number; none: number; flags: Record<string, number> }
export interface LanguageCell { vulnerable: number; caught: number; secure: number; flagged: number }

export interface Confusion {
  threshold: number; columns: string[]; rows: string[];
  vulnerable: Record<string, ConfusionCell>; secure: Record<string, ConfusionCell>;
  languages: Record<string, Record<string, LanguageCell>>;
}

export type Outcome = "caught" | "missed" | "false-alarm" | "quiet";

export interface DecisionRow {
  id: string; pair: string; vulnerable: boolean; target: string; language: string; source: string; split: string;
  outcome: Outcome; alerts: Record<string, number>; flagged: string[]; to_t2: string[]; escalated: string[]; dismissed: string[];
  t3_called: boolean; right_category: boolean; severity: number | null; top: number;
  p2: Record<string, number>; p3: Record<string, number>; gpu_seconds: number;
}

export interface Decisions { applied: { use_t2: boolean; use_t3: boolean }; counts: Record<Outcome, number>; rows: DecisionRow[] }

export interface SavedPolicy { id: string; name: string; policy: Policy; saved: number }
