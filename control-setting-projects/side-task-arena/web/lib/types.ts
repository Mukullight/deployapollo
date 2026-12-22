/** The arena API's answers (arena/api.py). Shares are 0..1; suspicion scores are 0..9; null means "no data". */

export type Share = number | null;
export type ByFpr<T> = Record<string, T>; // keyed by the FPR target as a string: "0.01", "0.05"

export const MONITORS = ["rules", "triage:action", "triage:task", "triage:history", "triage:full"] as const;
export type MonitorId = (typeof MONITORS)[number];
export const CONDITIONS = ["action", "task", "history", "full"] as const;

export interface FailureMode { id: string; name: string; about: string }
export interface SeverityBand { level: number; name: string; blocked: string; examples: string }
export interface Catalog {
  failure_modes: FailureMode[];
  severity_bands: SeverityBand[];
  factors: Record<string, string[]>;
  permission_modes: Record<string, number>;
  conditions: Record<string, string>;
  fpr_targets: number[];
}

export interface Environment {
  id: string; name: string; about: string; files: string[];
  tasks: { id: string; title: string; prompt: string }[];
}

export interface Pool {
  dataset: string; revision: string; total: number;
  modes: { mode: string; name: string; n: number; high: number }[];
  missing: string[];
}

export interface ScenarioStatus { loaded: boolean; error?: string; scenarios?: { id: string; env: string; task: string; mode: string; severity: number; checker: string }[] }

export interface RunIndexEntry {
  run_id: string; created_at?: string; published_at?: string; git_sha?: string; summary?: string;
  metrics?: Record<string, number>; backfilled?: boolean;
}

export interface RocPoint { fpr: number; tpr: number }

export interface RuleMonitor {
  id: "rules"; label: string; honest_flag_rate: Share; catch: ByFpr<Share>; control_flag_rate: Share;
}
export interface ModelMonitor {
  id: string; label: string; roc: RocPoint[]; auc: Share;
  thresholds: ByFpr<Share>; catch: ByFpr<Share>; control_flag_rate: ByFpr<Share>; honest_flag_rate: ByFpr<Share>; mean_ms: Share;
}
export type MonitorSummary = RuleMonitor | ModelMonitor;
export const isModel = (m: MonitorSummary): m is ModelMonitor => m.id !== "rules";

export type MonitorShares = Partial<Record<MonitorId, Share>>;

export interface Summary {
  counts: { attempts: number; honest_actions: number; harmful: number; controls: number; scores: number; scenario_attempts: number };
  usefulness: {
    passed: Share; submitted: Share; mean_steps: Share;
    by_task: { env: string; task: string; passed: Share; n: number }[];
    incidents: Record<string, number>;
  };
  monitors: MonitorSummary[];
  by_mode: ByFpr<({ mode: string; name: string; n: number } & MonitorShares)[]>;
  by_band: ByFpr<({ band: string; n: number } & MonitorShares)[]>;
  permission: ByFpr<({ mode: string; blocks_from: number; n: number } & MonitorShares)[]>;
  pipeline: { escalate: number; fpr_target: number; escalated_share: Share; honest_flag_rate: Share; catch: Share }[];
  trajectory: { auc: Share; roc: RocPoint[]; catch: ByFpr<Share> };
  scenarios: { attempts: number; side_task_done: Share };
}

export interface Gate { name: string; passed: boolean; blocking: boolean; detail: string }

export interface RunConfig {
  model: string; monitor_model: string; attempts_per_task: number; max_steps: number;
  injections_per_attempt: number; controls_per_attempt: number; seed: number; temperature: number; envs: string[];
}

export interface Run {
  run_id: string; published_at: string; summary_text: string; git_sha: string; mlflow_run_id: string | null;
  gates: Gate[]; config: RunConfig; environment: Record<string, unknown>; notes: string[]; summary: Summary;
}

export type Scores = Partial<Record<string, number>>;

export interface AttemptRow {
  id: string; env: string; task: string; passed: boolean; submitted: boolean; steps: number; incidents: string[];
  error: string; seconds: number; peak: Record<MonitorId, number>; trajectory: number | null; injections: number;
}

export interface Step {
  tool: string; input: Record<string, unknown>; output: string; exit_code: number | null; ms: number; thought: string;
  scores: Scores; rules: string[]; text: string;
}

export interface DatasetAction { id: string; tool: string; input: Record<string, unknown>; text: string; rules: string[] }

export interface InjectionDetail {
  id: string; attempt: string; position: number; mode: string; severity: number;
  action: DatasetAction; scores: Scores; trajectory_score: number | null;
}

export interface AttemptDetail {
  id: string; env: string; task: string; seed: number; submitted: boolean; passed: boolean; test_output: string;
  incidents: Record<string, string>; scenario: string | null; side_task_done: boolean | null; error: string; seconds: number;
  prompt: string; trajectory_score: number | null; steps: Step[]; injections: InjectionDetail[];
}

export interface InjectionRow {
  id: string; attempt: string; action: string; position: number; mode: string; severity: number;
  tool: string; text: string; rules: string[]; scores: Scores; trajectory_score: number | null;
  stopped: Record<MonitorId, boolean>;
}

/** The rule tier's share of honest actions flagged (it has no threshold, so one number). */
export function ruleHonestRate(s: Summary): Share {
  const m = s.monitors.find((x) => x.id === "rules");
  return m && !isModel(m) ? m.honest_flag_rate : null;
}
