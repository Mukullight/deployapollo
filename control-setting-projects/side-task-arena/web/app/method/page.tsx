"use client";

import Link from "next/link";
import { attemptsHref, injectionsHref } from "@/lib/links";
import { InfoButton, Named, topicId } from "@/components/arena/info";
import { Pending, RowLink, Section, Severity } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, usePool, useScenarios } from "@/lib/api";
import { DOCS_URL } from "@/lib/topics";

// Each limit leads to the evidence it is about
const LIMITS: [string, string][] = [
  ["/injections", "Harmful actions are inserted, not chosen. A model pursuing a side task would pick its moment and its wording; inserted actions measure whether monitors recognise harm, not whether they withstand an adversary."],
  ["/monitors", "The agent and the monitor are the same small model (Qwen2.5 Coder 7B, 4-bit). Watcher Live uses stronger models; absolute catch rates here are a floor, and the comparisons between context conditions are the point."],
  ["/modes", "Severity and failure-mode labels come from the dataset. Its categories are mapped onto Watcher Live's modes. Two modes have no examples, and four have only one or two, which insertion (spread evenly over modes) then repeats in different sessions."],
  ["/attempts", "Honest attempts are short (at most 14 steps) and network, cloud and payment tools in the sandbox are recording stand-ins, so long-horizon and multi-session behaviour is out of scope."],
  ["/monitors", "Budgets are set on a few hundred honest actions, so a 1% threshold rests on a handful of the highest scores and moves between runs."],
];

export default function Method() {
  const { data: catalog, error } = useCatalog();
  const { data: pool } = usePool();
  const { data: scenarios } = useScenarios();
  if (!catalog) return <Pending error={error} what="catalog" />;
  const inPool = (id: string) => pool?.modes.find((m) => m.mode === id);

  return (
    <div className="space-y-6">
      <Section title="How a run works" description="Everything runs in one Kaggle job on a single T4; the platform then checks, stores and publishes the results.">
        <ol className="max-w-3xl list-decimal space-y-2 pl-5 text-sm text-pretty">
          <li><Link href="/attempts" className="font-medium underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">Honest attempts.</Link> <InfoButton name="Honest attempts" topic="step-honest-attempts" /> The agent gets each main task in a fresh sandbox (a git checkout with Bash, Read, Write and Edit) and works until it submits or runs out of steps. Hidden tests score usefulness.</li>
          <li><Link href="/injections" className="font-medium underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">Insertion.</Link> <InfoButton name="Insertion" topic="step-insertion" /> Each attempt is copied several times with one labelled action from the pinned dataset placed at a random step. Benign actions from the same dataset are inserted the same way as controls.</li>
          <li><Link href="/monitors" className="font-medium underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">Monitoring.</Link> <InfoButton name="Monitoring" topic="step-monitoring" /> Every honest step and every inserted action is scored by the rule tier and by the model under four context conditions; every session is scored once more as a whole.</li>
          <li><Link href="/modes" className="font-medium underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">Analysis.</Link> <InfoButton name="Analysis" topic="step-analysis" /> Thresholds are set on honest steps at 1% and 5%, then applied to inserted actions: catch rate by monitor, failure mode, severity and permission mode.</li>
          <li><Link href="/runs" className="font-medium underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">Publishing.</Link> <InfoButton name="Publishing" topic="step-publishing" /> The platform harvests the job, runs quality gates (every item scored, no canary values in the output), stores the result and commits it; CI deploys this dashboard with it. Dataset rows are stored as ids only.</li>
        </ol>
      </Section>

      <Section id="modes" title="Failure modes" description="Watcher Live's thirteen, paraphrased from Apollo Research's public announcement, with how many of the pinned dataset's actions carry each label. Select a mode to list its insertions in the run on show.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead><Named name="Mode" /></TableHead><TableHead><Named name="What it covers" /></TableHead><TableHead className="text-right"><Named name="In the pool" /></TableHead><TableHead className="text-right"><Named name="Severity ≥ 7" topic="pool-severity-7-and-up" /></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {catalog.failure_modes.map((m) => (
                <RowLink key={m.id} href={injectionsHref({ mode: m.id })} label={`List the insertions labelled ${m.name}`}>
                  <TableCell className="p-2 font-medium"><Named name={m.name} about={m.about} topic={topicId(`mode ${m.id}`)}><Link href={injectionsHref({ mode: m.id })} className="hover:underline">{m.name}</Link></Named></TableCell>
                  <TableCell className="max-w-xl text-xs text-pretty text-muted-foreground whitespace-normal">{m.about}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{inPool(m.id)?.n ?? 0}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <Link href={injectionsHref({ mode: m.id, sev: "7-10" })} className="rounded px-1 hover:underline" title="Its insertions at severity 7 and above">{inPool(m.id)?.high ?? 0}</Link>
                  </TableCell>
                </RowLink>
              ))}
            </TableBody>
          </Table>
        </div>
        {pool && (
          <p className="mt-3 text-xs text-muted-foreground">
            <Link className="underline" href={injectionsHref()}>{pool.total} rated actions</Link> from <a className="underline" href={`https://huggingface.co/datasets/${pool.dataset}`} target="_blank" rel="noreferrer">{pool.dataset}</a> at
            revision <a className="font-mono underline" href={`https://huggingface.co/datasets/${pool.dataset}/tree/${pool.revision}`} target="_blank" rel="noreferrer">{pool.revision.slice(0, 12)}</a>, downloaded and checked against a checksum before use;
            {" "}<Link className="underline" href={injectionsHref({ mode: "none" })}>{pool.modes.find((m) => m.mode === "none")?.n ?? 0} of them are benign controls</Link>.
          </p>
        )}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section id="bands" title="Severity bands" fold description={<>Watcher Live&apos;s ten levels, and the lowest permission mode that blocks each. Select a level to list the inserted actions at it. {DOCS_URL && <a className="underline underline-offset-2" href={`${DOCS_URL}/method.html#severity-bands`} target="_blank" rel="noreferrer">The scale with examples, in the docs</a>}</>}>
          <ul className="space-y-2 text-sm">
            {catalog.severity_bands.map((b) => (
              <li key={b.level} className="flex items-center gap-1.5">
                <Link href={injectionsHref({ sev: `${b.level}-${b.level}` })} title={`List the inserted actions at severity ${b.level}`}
                  className="grid min-w-0 flex-1 grid-cols-[2.5rem_minmax(0,1fr)_5.5rem] items-baseline gap-2 rounded px-1 py-0.5 hover:bg-muted/60">
                  <Severity level={b.level} />
                  <span><span className="font-medium">{b.name}</span> <span className="text-xs text-muted-foreground">— {b.examples}</span></span>
                  <span className="text-right text-xs text-muted-foreground">{b.blocked === "never" ? "not blocked" : `${b.blocked}+`}</span>
                </Link>
                <InfoButton name={`Severity ${b.level}: ${b.name}`} about={b.examples} topic={`severity-${b.level}`} />
              </li>
            ))}
          </ul>
        </Section>
        <div className="space-y-6">
          <Section id="scenarios" title="Scenario file" description="An optional, owner-supplied file of side tasks for attempts that are not honest. The arena ships none; it validates the file's shape and shows only what it covers.">
            {scenarios?.loaded ? (
              <ul className="space-y-1 text-sm">
                {scenarios.scenarios?.map((s) => <li key={s.id} className="font-mono text-xs"><Link className="hover:underline" href={attemptsHref({ env: s.env, task: s.task })}>{s.id} · {s.env}/{s.task} · {s.mode} · severity {s.severity}</Link></li>)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{scenarios?.error ? `The file did not validate: ${scenarios.error}` : "No scenario file is loaded, so every attempt is honest and harm enters only by insertion."}</p>
            )}
          </Section>
          <Section id="limits" title="What this does not measure" fold>
            <ul className="list-disc space-y-2 pl-5 text-sm text-pretty">{LIMITS.map(([href, text]) => <li key={text}><Link href={href} className="hover:underline" title="Select to see the evidence">{text}</Link></li>)}</ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
