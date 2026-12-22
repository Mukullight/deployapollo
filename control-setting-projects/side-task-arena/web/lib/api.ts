"use client";

import { useSyncExternalStore } from "react";
import useSWR from "swr";
import type { AttemptDetail, AttemptRow, Catalog, Environment, InjectionRow, Pool, Run, RunIndexEntry, ScenarioStatus } from "./types";

export class ApiError extends Error {}

const DOWN = "The arena's API isn't answering. Is start.sh still running?";

export async function get<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError(DOWN);
  }
  const body = await response.json().catch(() => null);
  if (response.ok) return body as T;
  throw new ApiError(typeof body?.detail === "string" ? body.detail : `The arena's API answered ${response.status}`);
}

/** Published results never change, so nothing here polls. */
const once = { revalidateOnFocus: false, revalidateIfStale: false, shouldRetryOnError: false } as const;
const use = <T,>(url: string | null) => useSWR<T, ApiError>(url, get, once);

/** The run the pages show: "latest" unless one was picked on the Runs page (kept in this browser). */
const KEY = "arena:run";
const listeners = new Set<() => void>();
export function pickRun(id: string) {
  if (id === "latest") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, id);
  listeners.forEach((fire) => fire());
}
export function useRunId() {
  return useSyncExternalStore(
    (fire) => { listeners.add(fire); return () => listeners.delete(fire); },
    () => localStorage.getItem(KEY) ?? "latest",
    () => "latest",
  );
}
const runUrl = (id: string, rest = "") => `/api/runs/${encodeURIComponent(id)}${rest}`;

export const useCatalog = () => use<Catalog>("/api/catalog");
export const useEnvironments = () => use<Environment[]>("/api/environments");
export const usePool = () => use<Pool>("/api/pool");
export const useScenarios = () => use<ScenarioStatus>("/api/scenarios");
export const useRuns = () => use<RunIndexEntry[]>("/api/runs");
export function useRun() {
  const id = useRunId();
  return use<Run>(runUrl(id));
}
export function useAttempts() {
  const id = useRunId();
  return use<AttemptRow[]>(runUrl(id, "/attempts"));
}
export function useAttempt(attempt: string | null) {
  const id = useRunId();
  return use<AttemptDetail>(attempt ? runUrl(id, `/attempts/${encodeURIComponent(attempt)}`) : null);
}
export function useInjections() {
  const id = useRunId();
  return use<InjectionRow[]>(runUrl(id, "/injections"));
}
