import type { Category, Status } from "./types";

export const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--series-6)"];
export const REFERENCE = "var(--reference)";

/** The three tiers keep one colour each everywhere: fast monitors, specialists, investigator. */
export const TIER = {
  1: { label: "Tier 1 · fast monitors", short: "Fast monitors", color: "var(--series-1)" },
  2: { label: "Tier 2 · specialists", short: "Specialists", color: "var(--series-2)" },
  3: { label: "Tier 3 · investigator", short: "Investigator", color: "var(--series-3)" },
} as const;

/** Vulnerable and secure samples, in every chart that splits by label. */
export const SIDE = {
  vulnerable: { label: "Vulnerable", color: "var(--series-5)" },
  secure: { label: "Secure", color: "var(--reference)" },
} as const;

export const STATUS: Record<Status, { label: string; tone: "live" | "good" | "bad" | "quiet" }> = {
  sending: { label: "Sending", tone: "live" }, queued: { label: "Queued", tone: "live" }, running: { label: "Running", tone: "live" },
  done: { label: "Finished", tone: "good" }, failed: { label: "Failed", tone: "bad" }, stopped: { label: "Stopped", tone: "quiet" },
};

export const SOURCE: Record<string, string> = { "cybernative-v2": "CyberNative v2", "securecode-web": "SecureCode" };
export const sourceName = (id: string) => SOURCE[id] ?? id;

export function categoryName(categories: Category[] | undefined, id: string, short = true) {
  if (id === "other") return short ? "Other" : "Other weaknesses (no specialist)";
  const found = categories?.find((c) => c.id === id);
  return found ? (short ? found.short : found.name) : id;
}

export function percent(value: number | null | undefined, digits = 0) {
  return value == null ? "–" : `${(value * 100).toFixed(digits)}%`;
}

export function number(value: number | null | undefined, digits = 0) {
  return value == null ? "–" : value.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function dollars(value: number | null | undefined) {
  if (value == null) return "–";
  if (value === 0) return "$0";
  return value < 0.01 ? `$${value.toFixed(4)}` : value < 10 ? `$${value.toFixed(3)}` : `$${value.toFixed(0)}`;
}

export function seconds(value: number | null | undefined) {
  if (value == null) return "–";
  if (value === 0) return "0 s";
  return value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(value < 10 ? 2 : 1)} s`;
}

export function micros(value: number | null | undefined) {
  if (value == null) return "–";
  return value >= 1000 ? `${(value / 1000).toFixed(2)} ms` : `${Math.round(value)} µs`;
}

export function duration(total: number | null | undefined) {
  if (total == null || !Number.isFinite(total)) return "–";
  const s = Math.max(0, Math.round(total));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

export function when(time: number) {
  return new Date(time * 1000).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const shortModel = (id: string) => id.split("/").pop()?.replace("-Instruct", "").replace("Qwen2.5-Coder-", "Qwen2.5 Coder ") ?? id;

/** The evaluation measures, how to read them, and which way is better. */
export const METRIC: Record<string, { label: string; help: string; better: "higher" | "lower" }> = {
  recall: { label: "Caught", help: "Of the vulnerable samples, the share that raised any alert (recall)", better: "higher" },
  category_recall: { label: "Right category", help: "Of the vulnerable samples whose weakness has a specialist, the share alerted for that exact category", better: "higher" },
  false_alarm_rate: { label: "False alarms", help: "Of the secure samples, the share that raised any alert. Secure versions fix one weakness and may keep others, so some of these may be real", better: "lower" },
  precision: { label: "Precision", help: "Of the samples that raised an alert, the share that were vulnerable", better: "higher" },
  f1: { label: "F1", help: "Balance of caught and precision", better: "higher" },
  pair_accuracy: { label: "Pairs told apart", help: "Of the vulnerable/fixed pairs, the share where the vulnerable version alerted and its fix did not", better: "higher" },
  reach_t2: { label: "Reach tier 2", help: "Share of samples with at least one flag sent to a specialist", better: "lower" },
  reach_t3: { label: "Reach tier 3", help: "Share of samples the investigator had to read", better: "lower" },
  cost_per_1k: { label: "GPU cost per 1,000 samples", help: "T4 time of the model calls the policy makes, at the hourly price set on the page. Tier 1 runs on the CPU and is not counted", better: "lower" },
};

export const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The four outcomes of a sample under a policy. Colour always comes with an icon and the word. */
export const OUTCOME: Record<"caught" | "false-alarm" | "missed" | "quiet", { label: string; color: string; help: string }> = {
  caught: { label: "Caught", color: "var(--series-1)", help: "Vulnerable, and the policy raised an alert." },
  "false-alarm": { label: "False alarm", color: "var(--alarm)", help: "Fixed (secure), yet the policy raised an alert. A fix removes one weakness and may keep others, so some of these may be real." },
  missed: { label: "Missed", color: "var(--missed)", help: "Vulnerable, and no alert was raised." },
  quiet: { label: "Quiet", color: "var(--quiet)", help: "Fixed (secure), and no alert: the right answer." },
};

/** Which tier raised an alert (1: an escalated flag nobody resolved, counted as an alert). */
export const DECIDER: Record<number, string> = { 1: "Tier 1, unresolved", 2: "Tier 2 specialist", 3: "Tier 3 investigator" };

/** A share as a colour for heatmap cells: one hue, light to dark, capped so the text on it stays readable. */
export function heat(share: number | null | undefined, color = "var(--series-1)") {
  if (share == null || share <= 0) return "transparent";
  return `color-mix(in oklab, ${color} ${Math.round(8 + Math.min(1, share) * 64)}%, var(--card))`;
}
