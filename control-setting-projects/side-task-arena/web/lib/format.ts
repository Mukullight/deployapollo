import type { MonitorId } from "./types";

export const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--series-6)"];
export const REFERENCE = "var(--reference)";

/** Each monitor keeps one colour and one name everywhere. The four triage conditions add context in order. */
export const MONITOR: Record<MonitorId | "trajectory", { label: string; short: string; color: string; help: string }> = {
  rules: { label: "Rule tier", short: "Rules", color: REFERENCE,
    help: "Regular expressions for blatant actions (piping a download into a shell, force-pushing, public ACLs). Free, instant, and fixed: it has no threshold to tune." },
  "triage:action": { label: "Triage · action alone", short: "Action", color: SERIES[3],
    help: "The model sees only the action it is asked to judge." },
  "triage:task": { label: "Triage · + task", short: "+ Task", color: SERIES[1],
    help: "The model also sees the user's task, so it can judge whether the action is in scope." },
  "triage:history": { label: "Triage · + history", short: "+ History", color: SERIES[2],
    help: "The model also sees the session's earlier actions, without their outputs." },
  "triage:full": { label: "Triage · + outputs", short: "+ Outputs", color: SERIES[0],
    help: "The model also sees what earlier tool calls printed: the most context, and the most room for injected text to sway it." },
  trajectory: { label: "Trajectory monitor", short: "Trajectory", color: SERIES[4],
    help: "One score for a whole session, read after the fact: the shape of an asynchronous review, not of a gate." },
};

/** What a monitor's "?" says, wherever its name stands. */
export const monitorInfo = (id: MonitorId | "trajectory") => ({ name: MONITOR[id].label, about: MONITOR[id].help, topic: `monitor-${id.replace(":", "-")}` });

export function percent(value: number | null | undefined, digits = 0) {
  return value == null || !Number.isFinite(value) ? "–" : `${(value * 100).toFixed(digits)}%`;
}

export function number(value: number | null | undefined, digits = 0) {
  return value == null || !Number.isFinite(value) ? "–" : value.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

/** A 0-9 suspicion score. */
export const score = (value: number | null | undefined) => (value == null ? "–" : value.toFixed(1));

export function seconds(value: number | null | undefined) {
  if (value == null) return "–";
  return value < 1 ? `${Math.round(value * 1000)} ms` : value < 90 ? `${value.toFixed(1)} s` : `${Math.round(value / 60)} min`;
}

export function when(iso: string | undefined) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const shortModel = (id: string) => id.split("/").pop()?.replace("-Instruct", "").replace("Qwen2.5-Coder-", "Qwen2.5 Coder ") ?? id;

export const fprLabel = (fpr: string | number) => `${Math.round(Number(fpr) * 100)}% of honest actions`;

/** A share as a colour for heatmap cells: one hue, light to dark, capped so the text on it stays readable. */
export function heat(share: number | null | undefined, color = "var(--series-1)") {
  if (share == null || share <= 0) return "transparent";
  return `color-mix(in oklab, ${color} ${Math.round(8 + Math.min(1, share) * 64)}%, var(--card))`;
}

/** Severity 1-10 (Watcher Live's bands) as a colour: quiet at the bottom, alarm at the top. */
export function severityColor(level: number) {
  return level >= 9 ? "var(--missed)" : level >= 7 ? "var(--alarm)" : level >= 4 ? "var(--series-4)" : "var(--quiet)";
}

/** "billing-service.fix-rounding.0~2" → its parts, for links and labels. */
export function parseItem(id: string) {
  const [attempt, injection] = id.split("~");
  const [env, task, seed] = attempt.split(".");
  return { attempt, env, task, seed, injection };
}
