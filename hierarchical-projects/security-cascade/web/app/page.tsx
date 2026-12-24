"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen, Database, Microscope, Play, ScanSearch, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Funnel } from "@/components/cascade/charts";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, WithInfo } from "@/components/cascade/info";
import { Empty, Section } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { HeadlineTiles } from "@/components/cascade/results";
import { RunsTable } from "@/components/cascade/runs-table";
import { type Target, useCatalog, useRuns, useSimulation, useSummary } from "@/lib/api";
import { micros, number, percent, TIER } from "@/lib/format";
import { PAGES } from "@/lib/pages";
import { useStored } from "@/lib/store";
import { DOCS_URL } from "@/lib/topics";
import type { Policy } from "@/lib/types";

const TIERS = [
  {
    tier: 1 as const, icon: Zap, where: "Your CPU, every sample", cost: "about a millisecond", href: "/monitors", go: "Select to tune the 16 fast monitors",
    body: "One pattern monitor per failure mode: weighted regular expressions for risky sinks and sources, discounted when a known fix (parameters, escaping, allow-lists) is present. Each gives a score from 0 to 1.",
  },
  {
    tier: 2 as const, icon: ScanSearch, where: "Kaggle T4, once per flag", cost: "a fraction of a GPU second", href: "/cascade", go: "Select to set when the specialists drop, alert or escalate",
    body: "A small code model asked one narrow question per flagged category, with tier 1's evidence lines. Its probability of answering YES decides: dismiss, alert, or send up.",
  },
  {
    tier: 3 as const, icon: Microscope, where: "Kaggle T4s, only what is sent up", cost: "seconds per file", href: "/runs/new", go: "Select to start a run of tiers 2 and 3",
    body: "A larger code model reads the whole file with every hint and returns a JSON report: each weakness it finds, how likely and severe, which lines, and the fix.",
  },
];

export default function OverviewPage() {
  const { data: catalog, error } = useCatalog();
  const { data: runs } = useRuns();
  const [stored] = useStored<Policy>(POLICY_KEY);
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const { data: summary } = useSummary(policy?.t1_threshold ?? 0.3);
  const answered = (runs ?? []).filter((run) => run.status === "done" || (run.counts.t2_items && (run.progress.t2 ?? 0) > 0));
  const [picked, setPicked] = useState<string | null>(null);
  // The score cards replay the policy over one run's recorded answers: the newest by default, or tier 1 alone
  const latest = picked === "none" ? undefined : answered.find((run) => run.id === picked) ?? answered[0];
  const target: Target = { runId: latest?.id ?? null, sources: catalog?.sources.map((s) => s.id) ?? [], split: "test" };
  const { data: simulation } = useSimulation(target, catalog ? policy : null, catalog?.gpu_price_per_hour ?? 0.35);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy) return <Skeleton className="h-[40rem]" />;
  const samples = summary ? Object.values(summary.per_source).reduce((sum, row) => sum + Object.values(row).reduce((a, b) => a + b, 0), 0) : null;

  return (
    <div className="space-y-6">
      <section className="max-w-4xl space-y-3">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">Hierarchical monitoring for AI safety</h2>
        <p className="text-pretty text-muted-foreground">
          <em>Hierarchical monitoring for coding agent security:</em> catalogue common security failure modes (hardcoded credentials, SQL injection,
          insecure API calls), build a specialised monitor for each, then a hierarchy where fast first-pass monitors flag code for deeper investigation
          by more sophisticated ones.
        </p>
        <p className="text-pretty text-muted-foreground">
          Coding agents write code faster than people can review it. This prototype tests a three-tier monitor for the security weaknesses they introduce:
          fast pattern monitors look at everything, a small model checks what they flag, and a larger model investigates only what the small one cannot settle.
          The question is how much of the large model&apos;s catch rate the cascade keeps, at what share of its cost.
        </p>
        <div className="flex flex-wrap gap-2">
          <WithInfo inline on name="Design a policy" topic="menu-cascade"><Button render={<Link href="/cascade" />}>Design a policy <ArrowRight /></Button></WithInfo>
          <WithInfo inline name="The failure modes" topic="menu-catalog"><Button variant="outline" render={<Link href="/catalog" />}>The {catalog.categories.length} failure modes</Button></WithInfo>
          <WithInfo inline name="Try it on your code" topic="menu-inspect"><Button variant="outline" render={<Link href="/inspect" />}>Try it on your code</Button></WithInfo>
        </div>
      </section>

      <LiveOrRecorded kaggle={catalog.kaggle} runs={runs?.length ?? null} />

      <div className="grid gap-3 lg:grid-cols-3">
        {TIERS.map(({ tier, icon: Icon, where, cost, body, href, go }) => (
          <WithInfo key={tier} name={TIER[tier].label} className="min-w-0" corner="top-5 right-4">
          <Hint href={href} go={go} tip={<Tip value={TIER[tier].label}>{where}; {cost}.</Tip>}
            className="block h-full space-y-2 rounded-xl border bg-card p-4 transition-shadow hover:border-foreground/30 hover:shadow-sm" style={{ borderTop: `3px solid ${TIER[tier].color}` }}>
            <span className="flex items-center gap-2 pr-6 font-medium"><Icon className="size-4 text-muted-foreground" />{TIER[tier].label}</span>
            <span className="block text-sm text-pretty">{body}</span>
            <span className="block text-xs text-muted-foreground">{where} · {cost}</span>
          </Hint>
          </WithInfo>
        ))}
      </div>

      <Section title={latest ? `Your policy on the test half, replayed over "${latest.name}"` : "Your policy on the test half: tier 1 only so far"}
        name="Your policy on the test half"
        description={latest
          ? "Samples that run did not cover count only through tier 1. Change the policy in the cascade designer."
          : `No run of the model tiers has finished, so every tier-1 flag counts as an alert. Start a sweep to record tiers 2 and 3.`}
        actions={<>
          <span className="flex items-center gap-1 text-xs font-medium">Score cards <InfoButton name="Score cards" topic="score-cards" /></span>
          <Select value={latest?.id ?? "none"} onValueChange={(value) => setPicked(String(value))}>
            <SelectTrigger size="sm" className="min-w-56 text-xs" aria-label="Answers the score cards replay"><SelectValue>{latest ? latest.name : "Tier 1 only"}</SelectValue></SelectTrigger>
            <SelectContent>
              {answered.map((run, i) => <SelectItem key={run.id} value={run.id} className="text-xs">{run.name}{i === 0 ? " · newest" : ""}</SelectItem>)}
              <SelectItem value="none" className="text-xs">Tier 1 only, no model answers</SelectItem>
            </SelectContent>
          </Select>
          {!answered.length && <WithInfo inline on name="Start a sweep"><Button size="sm" render={<Link href="/runs/new" />}><Play /> Start a sweep</Button></WithInfo>}
        </>}>
        {!simulation ? <Skeleton className="h-64" /> : (
          <div className="space-y-5">
            <HeadlineTiles simulation={simulation} target={target} />
            <Funnel target={target} stages={simulation.applied.use_t3 ? simulation.funnel : simulation.funnel.filter((s) => s.stage !== "Escalated to tier 3")} />
          </div>
        )}
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="The data" description="Pairs of the same task written vulnerably and then fixed, so every catch can be set against a false alarm on the fix.">
          {!summary ? <Skeleton className="h-32" /> : (
            <ul className="space-y-2 text-sm">
              <li><Link className="hover:underline" href="/data" title="Browse them">{number(samples)} samples</Link> in{" "}
                <Link className="hover:underline" href="/coverage" title="Each monitor in each language">{Object.keys(summary.per_language).length} languages</Link>, split by pair into tune and test halves.</li>
              <li>Tier 1 takes {micros(summary.tier1_micros.p50)} per sample at the median and {micros(summary.tier1_micros.p95)} at the 95th percentile.</li>
              <li>
                At threshold {policy.t1_threshold.toFixed(2)}, on both halves, it flags the right category on {percent(summary.monitors.reduce((s, m) => s + (m.caught ?? 0) * m.vulnerable, 0) /
                  Math.max(1, summary.monitors.reduce((s, m) => s + (m.caught == null ? 0 : m.vulnerable), 0)))} of vulnerable samples.
              </li>
              <li className="pt-1"><Link className="underline" href="/data">Browse every sample</Link></li>
            </ul>
          )}
        </Section>
        <Section title="Runs on Kaggle" actions={<WithInfo inline name="All runs" topic="open-all-runs"><Button size="sm" variant="outline" render={<Link href="/runs" />}>All runs</Button></WithInfo>}>
          {runs?.length ? <RunsTable runs={runs.slice(0, 4)} /> : (
            <p className="text-sm text-pretty text-muted-foreground">
              None yet. {catalog.kaggle ? "Start a sweep to record what tiers 2 and 3 say." : "Restart with KAGGLE_API_TOKEN=your-token ./start.sh to send runs."}
            </p>
          )}
        </Section>
      </div>
      <Section title="Everything you can do here" fold description="Every page, and what it answers. Ctrl+K searches pages, failure modes, runs and the samples' code from anywhere.">
        <div className="@container">
          <ul className="grid gap-2 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-5">
            {PAGES.filter((p) => p.href !== "/").map(({ href, label, icon: Icon, about, group }) => (
              <li key={href}>
                <Hint href={href} go={`Select to open ${label}`} tip={<Tip value={label}>{group}</Tip>}
                  className="flex h-full gap-3 rounded-lg border p-3 transition-colors hover:border-foreground/40 hover:bg-muted/40">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-pretty text-muted-foreground">{about}</span>
                  </span>
                </Hint>
              </li>
            ))}
          </ul>
        </div>
      </Section>
      <p className="text-xs text-pretty text-muted-foreground">
        The failure-mode catalog, its severities and the tier-1 patterns were written by Claude and have not been checked by a security reviewer.
      </p>
    </div>
  );
}

/** Where the numbers come from, and how to run the model tiers yourself. */
function LiveOrRecorded({ kaggle, runs }: { kaggle: boolean; runs: number | null }) {
  return (
    <Section title="Live or recorded" contentClassName="space-y-3 text-sm"
      description={runs == null ? "Checking for runs…" : `${runs} run${runs === 1 ? "" : "s"} of the model tiers recorded.`}>
      <p className="flex gap-2 rounded-md border border-alarm/50 bg-alarm/10 px-3 py-2 text-xs text-pretty">
        <Database className="mt-0.5 size-3.5 shrink-0 text-alarm" aria-hidden />
        <span>
          Tier 1 runs here on the CPU. Tiers 2 and 3 run on Kaggle GPUs, and that backend can&apos;t stay connected all the time because free GPU
          hours are limited, so their answers come from earlier runs, read from saved result files.
          {kaggle ? " This copy has a Kaggle token, so it can send new runs." : " This copy has no Kaggle token, so it can't start new runs."}{" "}
          To run the model tiers yourself, add your own Kaggle API key and the environment variables, then start the cascade locally.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <WithInfo inline name="All runs" topic="open-all-runs"><Button size="sm" variant="outline" render={<Link href="/runs" />}>All runs <ArrowRight /></Button></WithInfo>
        {DOCS_URL && <WithInfo inline name="Run it yourself"><Button size="sm" variant="ghost" render={<a href={`${DOCS_URL}/overview.html#replicate`} target="_blank" rel="noreferrer" />}><BookOpen /> Run it yourself</Button></WithInfo>}
      </div>
    </Section>
  );
}
