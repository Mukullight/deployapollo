"use client";

import useSWR from "swr";
import type { Case, Catalog, ChatJob, Experiment, LogPoint, Notification, Prediction, Run, RunSummary, ValidationIssue } from "./types";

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
  throw new ApiError(typeof detail === "string" ? detail : `The lab's API answered ${response.status}`);
}

export async function get<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError("The lab's API isn't answering. Is start.sh still running?");
  }
  return reply<T>(response);
}

export async function post<T>(url: string, body: unknown, method: "POST" | "PUT" = "POST"): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("The lab's API isn't answering. Is start.sh still running?");
  }
  return reply<T>(response);
}

const fetcher = <T,>(url: string) => get<T>(url);

export function useCatalog() {
  return useSWR<Catalog>("/api/catalog", fetcher, { revalidateOnFocus: false });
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

export function useMetrics(id: string | undefined, live: boolean) {
  return useSWR<LogPoint[]>(id ? `/api/runs/${id}/metrics` : null, fetcher, { refreshInterval: live ? 5000 : 0 });
}

export function usePredictions(id: string | undefined, live: boolean) {
  return useSWR<Prediction[]>(id ? `/api/runs/${id}/predictions` : null, fetcher, { refreshInterval: live ? 10000 : 0 });
}

export function useCases(id: string | undefined) {
  return useSWR<Case[]>(id ? `/api/runs/${id}/cases` : null, fetcher, { revalidateOnFocus: false });
}

export function useChatJobs() {
  return useSWR<ChatJob[]>("/api/playground", fetcher, {
    refreshInterval: (jobs) => (jobs?.some((job) => ACTIVE.has(job.status)) ? 3000 : 20000),
  });
}

export function put<T>(url: string, body: unknown) {
  return post<T>(url, body, "PUT");
}

export function useExperiment() {
  return useSWR<Experiment>("/api/experiment", fetcher, { refreshInterval: 6000, revalidateOnFocus: true });
}

export function useNotifications() {
  return useSWR<{ items: Notification[]; unread: number; channels: Experiment["notify"] }>("/api/notifications", fetcher, { refreshInterval: 5000 });
}

export type Health = { ok: boolean; can_launch: boolean; hosted: boolean };

export function useHealth() {
  return useSWR<Health>("/api/health", fetcher, { revalidateOnFocus: false });
}
