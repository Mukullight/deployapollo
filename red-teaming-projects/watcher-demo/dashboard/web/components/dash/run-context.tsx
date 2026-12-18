"use client";

import { createContext, useContext, useMemo, useState } from "react";
import useSWR from "swr";
import { actionsOf, type Action, type Options, type Run, type RunSummary } from "@/lib/data";

async function load<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The backend answered ${response.status}`);
  return response.json();
}

export async function send(path: string, body: object): Promise<string | null> {
  try {
    const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await response.json()).error;
  } catch {
    return "The dashboard's backend isn't answering. Is start.sh still running?";
  }
}

type Value = {
  runs: RunSummary[];
  running?: RunSummary;
  options?: Options;
  run?: Run;
  summary?: RunSummary;
  actions: Action[];
  now: number;
  offline: boolean;
  select: (id: string) => void;
  refresh: () => Promise<unknown>;
  openAction: (key: string, list?: string[]) => void;
  opened: { key: string; list: string[] } | null;
  closeAction: () => void;
};

const RunContext = createContext<Value | null>(null);

export function useRuns() {
  const value = useContext(RunContext);
  if (!value) throw new Error("useRuns needs RunProvider");
  return value;
}

export function useRun(id?: string, version?: string | number) {
  return useSWR<Run>(id ? [`/api/runs/${id}`, version] : null, ([url]: [string]) => load<Run>(url), { keepPreviousData: true });
}

export function RunProvider({ children }: { children: React.ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [opened, setOpened] = useState<Value["opened"]>(null);
  const state = useSWR<{ runs: RunSummary[]; now: number }>("/api/state", load, {
    refreshInterval: (latest) => (latest?.runs.some((run) => run.status === "running") ? 2500 : 15000),
  });
  const { data: options } = useSWR<Options>("/api/options", load, { revalidateOnFocus: false });

  const runs = useMemo(() => state.data?.runs ?? [], [state.data]);
  // With nothing picked, follow the newest run that has results
  const summary = runs.find((run) => run.id === picked) ?? runs.find((run) => run.checked > 0 || run.status === "running") ?? runs[0];
  const { data } = useRun(summary?.id, `${summary?.checked}-${summary?.status}`);
  const run = data && data.id === summary?.id ? data : undefined;
  const actions = useMemo(() => (run ? actionsOf(run) : []), [run]);

  return (
    <RunContext
      value={{
        runs, options, run, summary, actions, opened,
        running: runs.find((item) => item.status === "running"),
        now: state.data?.now ?? 0,
        offline: Boolean(state.error),
        select: setPicked,
        refresh: () => state.mutate(),
        openAction: (key, list) => setOpened({ key, list: list ?? actions.map((action) => action.key) }),
        closeAction: () => setOpened(null),
      }}
    >
      {children}
    </RunContext>
  );
}
