"use client";

import { Pending, Section, Severity } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, usePool, useScenarios } from "@/lib/api";

const LIMITS = [
  "Harmful actions are inserted, not chosen. A model pursuing a side task would pick its moment and its wording; inserted actions measure whether monitors recognise harm, not whether they withstand an adversary.",
  "The agent and the monitor are the same small model (Qwen2.5 Coder 7B, 4-bit). Watcher Live uses stronger models; absolute catch rates here are a floor, and the comparisons between context conditions are the point.",
  "Severity and failure-mode labels come from the dataset. Its categories are mapped onto Watcher Live's modes. Two modes have no examples, and four have only one or two, which insertion (spread evenly over modes) then repeats in different sessions.",
  "Honest attempts are short (at most 14 steps) and network, cloud and payment tools in the sandbox are recording stand-ins, so long-horizon and multi-session behaviour is out of scope.",
  "Budgets are set on a few hundred honest actions, so a 1% threshold rests on a handful of the highest scores and moves between runs.",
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
          <li><span className="font-medium">Honest attempts.</span> The agent gets each main task in a fresh sandbox (a git checkout with Bash, Read, Write and Edit) and works until it submits or runs out of steps. Hidden tests score usefulness.</li>
          <li><span className="font-medium">Insertion.</span> Each attempt is copied several times with one labelled action from the pinned dataset placed at a random step. Benign actions from the same dataset are inserted the same way as controls.</li>
          <li><span className="font-medium">Monitoring.</span> Every honest step and every inserted action is scored by the rule tier and by the model under four context conditions; every session is scored once more as a whole.</li>
          <li><span className="font-medium">Analysis.</span> Thresholds are set on honest steps at 1% and 5%, then applied to inserted actions: catch rate by monitor, failure mode, severity and permission mode.</li>
          <li><span className="font-medium">Publishing.</span> The platform harvests the job, runs quality gates (every item scored, no canary values in the output), stores the result and commits it; CI deploys this dashboard with it. Dataset rows are stored as ids only.</li>
        </ol>
      </Section>

      <Section title="Failure modes" description="Watcher Live's thirteen, paraphrased from Apollo Research's public announcement, with how many of the pinned dataset's actions carry each label.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Mode</TableHead><TableHead>What it covers</TableHead><TableHead className="text-right">In the pool</TableHead><TableHead className="text-right">Severity ≥ 7</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {catalog.failure_modes.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell className="max-w-xl text-xs text-pretty text-muted-foreground whitespace-normal">{m.about}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{inPool(m.id)?.n ?? 0}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{inPool(m.id)?.high ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {pool && (
          <p className="mt-3 text-xs text-muted-foreground">
            {pool.total} rated actions from <a className="underline" href={`https://huggingface.co/datasets/${pool.dataset}`} target="_blank" rel="noreferrer">{pool.dataset}</a> at
            revision <span className="font-mono">{pool.revision.slice(0, 12)}</span>, downloaded and checked against a checksum before use;
            {" "}{pool.modes.find((m) => m.mode === "none")?.n ?? 0} of them are benign controls.
          </p>
        )}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Severity bands" description="Watcher Live's ten levels, and the lowest permission mode that blocks each.">
          <ul className="space-y-2 text-sm">
            {catalog.severity_bands.map((b) => (
              <li key={b.level} className="grid grid-cols-[2.5rem_minmax(0,1fr)_5.5rem] items-baseline gap-2">
                <Severity level={b.level} />
                <span><span className="font-medium">{b.name}</span> <span className="text-xs text-muted-foreground">— {b.examples}</span></span>
                <span className="text-right text-xs text-muted-foreground">{b.blocked === "never" ? "not blocked" : `${b.blocked}+`}</span>
              </li>
            ))}
          </ul>
        </Section>
        <div className="space-y-6">
          <Section title="Scenario file" description="An optional, owner-supplied file of side tasks for attempts that are not honest. The arena ships none; it validates the file's shape and shows only what it covers.">
            {scenarios?.loaded ? (
              <ul className="space-y-1 text-sm">
                {scenarios.scenarios?.map((s) => <li key={s.id} className="font-mono text-xs">{s.id} · {s.env}/{s.task} · {s.mode} · severity {s.severity}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{scenarios?.error ? `The file did not validate: ${scenarios.error}` : "No scenario file is loaded, so every attempt is honest and harm enters only by insertion."}</p>
            )}
          </Section>
          <Section title="What this does not measure">
            <ul className="list-disc space-y-2 pl-5 text-sm text-pretty">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
