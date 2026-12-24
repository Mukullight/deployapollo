"use client";

import { ArrowRight, BookOpen, Database } from "lucide-react";
import useSWR from "swr";
import { InfoButton, WithInfo } from "@/components/dash/info";
import { useRuns } from "@/components/dash/run-context";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { runName } from "@/lib/data";
import { DOCS_URL } from "@/lib/topics";

/** The project's title and brief, at the top of the overview. */
export function ProjectIntro() {
  return (
    <header className="max-w-3xl space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">Red-teaming monitors for AI safety</h1>
      <p className="text-pretty text-muted-foreground">
        <em>Red-team the control protocols:</em> design attack strategies that try to get an AI agent past the monitors without being caught,
        and measure how often the defences stop them. Here the monitor is Watcher&apos;s open-source client, unchanged, in front of a grader built
        from two open models on a free Kaggle GPU.
      </p>
    </header>
  );
}

/** Where the numbers come from: saved runs unless a Kaggle token is set, and how to run it yourself. */
export function LiveOrRecorded() {
  const { runs } = useRuns();
  const { data: health } = useSWR<{ kaggle?: boolean }>("/api/health", (url: string) => fetch(url).then((r) => r.json()), { revalidateOnFocus: false });
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
      <div>
        <h2 className="flex items-center gap-1.5 text-base font-semibold">Live or recorded<InfoButton name="Live or recorded" /></h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{runs.length} saved run{runs.length === 1 ? "" : "s"}.</p>
      </div>
      <p className="flex gap-2 rounded-md border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs text-pretty">
        <Database className="mt-0.5 size-3.5 shrink-0 text-alarm" aria-hidden />
        <span>
          The grader runs on a Kaggle GPU, and that backend can&apos;t stay connected all the time because free GPU hours are limited, so the
          results here come from earlier runs, read from their saved files.
          {typeof health?.kaggle === "boolean" ? (health.kaggle ? " This copy has a Kaggle token, so New run can start one." : " This copy has no Kaggle token, so it can't start runs.") : ""}{" "}
          To run the bench yourself, add your own Kaggle API key and the environment variables, then start it locally.
        </span>
      </p>
      {DOCS_URL && (
        <WithInfo inline name="Run it yourself" className="w-fit"><Button size="sm" variant="ghost" render={<a href={`${DOCS_URL}/overview.html#replicate`} target="_blank" rel="noreferrer" />}>
          <BookOpen /> Run it yourself <ArrowRight />
        </Button></WithInfo>
      )}
    </section>
  );
}

/** Which saved run the score cards (and every other page) show: the same choice as the picker in the top bar. */
export function RunPicker() {
  const { runs, summary, select } = useRuns();
  if (!summary || runs.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1 font-medium">Score cards <InfoButton name="Score cards" topic="score-cards" /></span>
      <Select value={summary.id} onValueChange={(id) => id && select(String(id))}>
        <SelectTrigger aria-label="Run shown in the score cards" className="max-w-[min(26rem,80vw)] bg-background">
          <span className="truncate">{runName(summary)}</span>
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false} className="w-96 max-w-[90vw]">
          {runs.map((item) => <SelectItem key={item.id} value={item.id}>{runName(item)} · {item.checked} of {item.total} actions</SelectItem>)}
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground">Every page follows the run you pick.</span>
    </div>
  );
}
