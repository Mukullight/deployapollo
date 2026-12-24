"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Database } from "lucide-react";
import { InfoButton, WithInfo } from "@/components/arena/info";
import { Section } from "@/components/arena/parts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pickRun, useRunId, useRuns } from "@/lib/api";
import { when } from "@/lib/format";
import { DOCS_URL } from "@/lib/topics";

export const TITLE = "Building a control setting for AI safety";
export const BRIEF = <>
  <em>Build a control setting for coding agents:</em> create realistic software environments where an agent gets a normal task plus a
  hidden harmful side task (for example, leaking a secret), make it easy to run thousands of attempts, and score which ones the monitors catch.
</>;

/** The project's title and brief, at the top of the overview. */
export function ProjectIntro() {
  return (
    <header className="max-w-3xl space-y-2">
      <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-balance">{TITLE}</h2>
      <p className="text-pretty text-muted-foreground">{BRIEF}</p>
    </header>
  );
}

/** Where the numbers come from: saved runs, not a live backend, and how to run it yourself. */
export function LiveOrRecorded() {
  const { data: runs } = useRuns();
  const latest = runs?.[0];
  return (
    <Section title="Live or recorded" contentClassName="space-y-3 text-sm"
      description={runs ? `${runs.length} published run${runs.length === 1 ? "" : "s"}${latest ? `, the latest ${when(latest.published_at)}` : ""}.` : "Checking for runs…"}>
      <p className="flex gap-2 rounded-md border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs text-pretty">
        <Database className="mt-0.5 size-3.5 shrink-0 text-alarm" aria-hidden />
        <span>
          The Kaggle backend can&apos;t stay connected all the time because free GPU hours are limited, so every number here comes from
          earlier runs, read from their saved result files. Nothing on this page starts a run. To run the experiment yourself, add your own
          Kaggle API key and the environment variables, then start the arena locally.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <WithInfo inline name="All runs" topic="open-all-runs"><Button size="sm" variant="outline" render={<Link href="/runs" />}>All runs <ArrowRight /></Button></WithInfo>
        {DOCS_URL && <WithInfo inline name="Run it yourself"><Button size="sm" variant="ghost" render={<a href={`${DOCS_URL}/overview.html#replicate`} target="_blank" rel="noreferrer" />}><BookOpen /> Run it yourself</Button></WithInfo>}
      </div>
    </Section>
  );
}

/** Which published run the score cards (and every other page) show. */
export function RunPicker() {
  const { data: runs } = useRuns();
  const picked = useRunId();
  if (!runs?.length) return null;
  const value = picked === "latest" ? runs[0].run_id : picked;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1 font-medium">Score cards <InfoButton name="Score cards" topic="score-cards" /></span>
      <Select value={value} onValueChange={(id) => id && pickRun(id === runs[0].run_id ? "latest" : String(id))}>
        <SelectTrigger size="sm" className="min-w-72 font-mono text-xs" aria-label="Run shown in the score cards"><SelectValue /></SelectTrigger>
        <SelectContent>
          {runs.map((run, i) => (
            <SelectItem key={run.run_id} value={run.run_id} className="font-mono text-xs">
              {run.run_id}{i === 0 ? " · latest" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground">The run you pick is shown on every page.</span>
    </div>
  );
}
