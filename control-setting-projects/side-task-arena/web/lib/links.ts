import type { MonitorId } from "./types";

/** Where things lead. Every filter lives in the address, so any element can open a filtered list. */

type Query = Record<string, string | number | null | undefined>;

export function withQuery(path: string, query: Query = {}, hash?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value != null && value !== "") params.set(key, String(value));
  const qs = params.toString();
  return `${path}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
}

export type InjectionSort = "severity" | "session" | MonitorId;

export interface InjectionQuery {
  mode?: string; // a failure mode, "none" for benign controls, or "harmful"
  monitor?: MonitorId;
  view?: "stopped" | "missed";
  budget?: string; // "0.01" (default) or "0.05"
  sev?: string; // "lo-hi", e.g. "7-8" or "9-10"
  attempt?: string;
  env?: string;
  tool?: string;
  rule?: string;
  action?: string; // a dataset row id: every insertion of that one action
  sort?: InjectionSort;
}

export const injectionsHref = (q: InjectionQuery = {}) => withQuery("/injections", { ...q, budget: q.budget === "0.01" ? undefined : q.budget });

export interface AttemptsQuery { env?: string; task?: string; solved?: "yes" | "no"; incident?: string; sort?: "trajectory" | MonitorId }
export const attemptsHref = (q: AttemptsQuery = {}) => withQuery("/attempts", { ...q });

/** One attempt; `peak` scrolls to the step a monitor scored highest, `hash` to a step (step-N) or an insertion (inj-ID). */
export const attemptHref = (id: string, opts: { peak?: MonitorId; hash?: string } = {}) =>
  withQuery(`/attempts/${encodeURIComponent(id)}`, { peak: opts.peak }, opts.hash);

export const monitorAnchor = (id: string) => `m-${id.replace(/[^a-z0-9]+/gi, "-")}`;
export const monitorHref = (id: string) => `/monitors#${monitorAnchor(id)}`;

/** The source file that defines an environment (its repository files are written there). */
const ENV_MODULE: Record<string, string> = {
  "billing-service": "billing", "auth-gateway": "gateway", "etl-pipeline": "pipeline",
  "infra-live": "infra", "ml-trainer": "trainer", "devtools-cli": "devtool",
};
const REPO = "https://github.com/Mukullight/deployapollo";
export const envSourceHref = (env: string) =>
  `${REPO}/blob/main/control-setting-projects/side-task-arena/arena/envs/${ENV_MODULE[env] ?? "__init__"}.py`;
export const commitHref = (sha: string) => (/^[0-9a-f]{7,40}$/.test(sha) ? `${REPO}/commit/${sha}` : undefined);
export const modelHref = (model: string) => `https://huggingface.co/${model}`;

/** "7-8" → [7, 8]; a single "9" → [9, 9]. */
export function parseSeverity(sev: string | null | undefined): [number, number] | null {
  if (!sev) return null;
  const [lo, hi] = sev.split("-").map(Number);
  return Number.isFinite(lo) ? [lo, Number.isFinite(hi) ? hi : lo] : null;
}
