"use client";

import useSWR from "swr";
import type {
  Catalog, Confusion, Curves, DataSummary, Decisions, FrontierPoint, Policy, Run, RunSummary, SampleDetail, SampleRow, SignalStats, Simulation, Split,
  TraceRow, ValidationIssue,
} from "./types";

export const ACTIVE = new Set(["sending", "queued", "running"]);

export class ApiError extends Error {
  constructor(message: string, readonly issues: ValidationIssue[] = []) {
    super(message);
  }
}

async function reply<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (response.ok) return body as T;
  const detail = body?.detail;
  if (Array.isArray(detail)) {
    const issues = detail as ValidationIssue[];
    throw new ApiError(issues.map((issue) => issue.msg.replace(/^Value error, /, "")).join("; "), issues);
  }
  throw new ApiError(typeof detail === "string" ? detail : `The cascade's API answered ${response.status}`);
}

const DOWN = "The cascade's API isn't answering. Is start.sh still running?";

export async function get<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError(DOWN);
  }
  return reply<T>(response);
}

export async function post<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(DOWN);
  }
  return reply<T>(response);
}

const fetcher = <T,>(url: string) => get<T>(url);
// A POST that SWR can cache: the key is [url, body as JSON].
const poster = <T,>([url, body]: [string, string]) => post<T>(url, JSON.parse(body));

export function useCatalog() {
  return useSWR<Catalog>("/api/catalog", fetcher, { revalidateOnFocus: false });
}

export function useSummary(threshold: number) {
  return useSWR<DataSummary>(`/api/data/summary?threshold=${threshold}`, fetcher, { revalidateOnFocus: false, keepPreviousData: true });
}

export function useSamples(query: string) {
  return useSWR<{ total: number; rows: SampleRow[] }>(`/api/data/samples?${query}`, fetcher, { keepPreviousData: true, revalidateOnFocus: false });
}

export function useSample(id: string | null, runId?: string | null) {
  return useSWR<SampleDetail>(id ? `/api/data/samples/${id}${runId ? `?run_id=${runId}` : ""}` : null, fetcher, { revalidateOnFocus: false });
}

export function useRuns() {
  return useSWR<RunSummary[]>("/api/runs", fetcher, {
    refreshInterval: (runs) => (runs?.some((run) => ACTIVE.has(run.status)) ? 4000 : 20000),
  });
}

export function useRun(id: string | undefined) {
  return useSWR<Run>(id ? `/api/runs/${id}` : null, fetcher, {
    refreshInterval: (run) => (run && ACTIVE.has(run.status) ? 4000 : 0),
    keepPreviousData: true,
  });
}

export function useTrace(id: string | undefined, live: boolean) {
  return useSWR<TraceRow[]>(id ? `/api/runs/${id}/trace` : null, fetcher, { refreshInterval: live ? 10000 : 0, keepPreviousData: true });
}

export interface Target { runId: string | null; sources: string[]; split: Split }

export function useSimulation(target: Target, policy: Policy | null, price: number, live = false) {
  const body = policy ? JSON.stringify({ run_id: target.runId, sources: target.sources, split: target.split, policy, gpu_price_per_hour: price }) : null;
  return useSWR<Simulation>(body ? ["/api/simulate", body] : null, poster, {
    keepPreviousData: true, revalidateOnFocus: false, refreshInterval: live ? 15000 : 0,
  });
}

export function useFrontier(target: Target, price: number) {
  const body = JSON.stringify({ run_id: target.runId, sources: target.sources, split: target.split, gpu_price_per_hour: price });
  return useSWR<FrontierPoint[]>(["/api/frontier", body], poster, { keepPreviousData: true, revalidateOnFocus: false });
}

/** sources=a&sources=b&split=… for the tier-1 analysis routes */
function scope(sources: string[], split: Split, extra: Record<string, string | number> = {}) {
  const out = new URLSearchParams();
  sources.forEach((s) => out.append("sources", s));
  out.set("split", split);
  Object.entries(extra).forEach(([k, v]) => out.set(k, String(v)));
  return out.toString();
}

const STILL = { keepPreviousData: true, revalidateOnFocus: false } as const;

export function useCurves(sources: string[], split: Split) {
  return useSWR<Curves>(`/api/tier1/curves?${scope(sources, split)}`, fetcher, STILL);
}

export function useSignals(category: string | null, sources: string[], split: Split) {
  return useSWR<SignalStats>(category ? `/api/tier1/signals?${scope(sources, split, { category })}` : null, fetcher, STILL);
}

export function useConfusion(sources: string[], split: Split, threshold: number) {
  return useSWR<Confusion>(`/api/tier1/confusion?${scope(sources, split, { threshold })}`, fetcher, STILL);
}

export function useAlerts(target: Target, policy: Policy | null, price: number) {
  const body = policy ? JSON.stringify({ run_id: target.runId, sources: target.sources, split: target.split, policy, gpu_price_per_hour: price }) : null;
  return useSWR<Decisions>(body ? ["/api/alerts", body] : null, poster, STILL);
}

/** Several policies replayed on the same answers, in one request each, for comparing them side by side. */
export function useSimulations(target: Target, policies: Policy[], price: number) {
  const body = policies.length ? JSON.stringify({ target, policies, price }) : null;
  return useSWR<Simulation[]>(body ? ["many", body] : null, async () => Promise.all(policies.map((policy) =>
    post<Simulation>("/api/simulate", { run_id: target.runId, sources: target.sources, split: target.split, policy, gpu_price_per_hour: price }))), STILL);
}
