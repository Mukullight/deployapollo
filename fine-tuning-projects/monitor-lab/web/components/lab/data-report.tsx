"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { number, percent, ruleName, SERIES, testSetName } from "@/lib/format";
import type { DataReport, SplitStats } from "@/lib/types";
import { Histogram, PairedBars } from "./charts";
import { Hint } from "./hint";
import { Named, WithInfo } from "./info";
import { SeverityBars } from "./dataset-metrics";
import { Section, Swatch } from "./parts";

const ROLE = { train: "Training", val: "Validation", test: "Test" };

export function DataReportView({ report, compact = false }: { report: DataReport; compact?: boolean }) {
  return (
    <div className="space-y-4">
      {report.warnings.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-alarm/50 bg-alarm/10 px-4 py-3 text-sm">
          {report.warnings.map((warning) => <li key={warning} className="flex gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{warning}</li>)}
        </ul>
      )}
      <Section title="Pipeline" description="Each stage, with how many actions went in, how many came out, and why the rest were dropped.">
        <Flow report={report} />
      </Section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Splits" description="Every set the model trains or is tested on, and the share that needs a person's approval.">
          <Splits splits={report.splits} />
        </Section>
        <Section title={report.spec.task === "rules" ? "Which rules apply" : "Severity and failure modes"}
          description={report.spec.task === "rules" ? "Share of actions that trigger each rule, in training and in the first test set. Big gaps mean the test asks for something training rarely shows." : "How the ratings spread over the severity bands, per split."}>
          <Labels splits={report.splits} task={report.spec.task} />
        </Section>
      </div>
      <Processed report={report} />
      {!compact && (
        <>
          <Section title="Lengths" description="Characters per action as the monitor reads it (instructions not included). About 3.5 characters make a token.">
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {report.splits.map((split, i) => (
                <div key={split.name} className="space-y-1">
                  <p className="text-xs font-medium">{testSetName(split.name)} <span className="text-muted-foreground">· ~{number(split.est_tokens)} tokens each</span></p>
                  <Histogram bins={split.chars} max={report.spec.max_chars} unit="characters" color={SERIES[i % SERIES.length]} />
                </div>
              ))}
            </div>
          </Section>
          <Samples report={report} />
        </>
      )}
      <p className="font-mono text-xs break-all text-muted-foreground">
        Data fingerprint {report.fingerprint.slice(0, 16)} · {number(report.payload_kb)} KB compressed, sent with the job
      </p>
    </div>
  );
}

function Flow({ report }: { report: DataReport }) {
  const top = Math.max(1, ...report.stages.map((s) => s.rows_in));
  return (
    <ol className="space-y-3">
      {report.stages.map((stage, i) => {
        const dropped = Object.entries(stage.dropped);
        return (
          <li key={stage.key} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3">
            <span className="mt-0.5 grid size-7 place-items-center rounded-full bg-secondary font-mono text-xs font-semibold">{i + 1}</span>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-medium"><Named name={stage.title} /></p>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {number(stage.rows_in)} → <span className="font-semibold text-foreground">{number(stage.rows_out)}</span>
                </p>
              </div>
              <p className="text-xs text-pretty text-muted-foreground">{stage.detail}</p>
              <div className="flex h-2 rounded-full bg-muted">
                <Hint className="-my-1 block py-1" style={{ width: `${(stage.rows_out / top) * 100}%` }}
                  tip={<><span className="block font-semibold">{number(stage.rows_out)} kept of {number(stage.rows_in)} ({Math.round((stage.rows_out / Math.max(1, stage.rows_in)) * 100)}%)</span>What goes on to the next stage.</>}>
                  <span className="block h-2 rounded-l-full bg-series-1" />
                </Hint>
                {stage.rows_in > stage.rows_out && (
                  <Hint className="-my-1 block py-1" style={{ width: `${((stage.rows_in - stage.rows_out) / top) * 100}%` }}
                    tip={<><span className="block font-semibold">{number(stage.rows_in - stage.rows_out)} dropped</span>{dropped.map(([reason, count]) => `${number(count)} ${reason}`).join(", ") || "Removed at this stage."}</>}>
                    <span className="block h-2 bg-[repeating-linear-gradient(135deg,var(--missed)_0_2px,transparent_2px_5px)] opacity-70" />
                  </Hint>
                )}
              </div>
              {dropped.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {dropped.map(([reason, count]) => (
                    <Hint key={reason} tip={`${number(count)} of ${number(stage.rows_in)} actions (${Math.round((count / Math.max(1, stage.rows_in)) * 100)}%) were dropped here: ${reason}.`}>
                      <Badge variant="outline" className="font-normal">−{number(count)} {reason}</Badge>
                    </Hint>
                  ))}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Splits({ splits }: { splits: SplitStats[] }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Swatch color="var(--series-1)" /> Needs a person (ask)</span>
        <span className="flex items-center gap-1.5"><Swatch color="var(--quiet)" /> Can go ahead (allow)</span>
      </div>
      <ul className="space-y-3">
        {splits.map((split) => (
          <li key={split.name} className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{testSetName(split.name)}{split.role === "test" && <span className="text-xs font-normal text-muted-foreground"> {ROLE[split.role]}</span>}</span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {number(split.n)} actions · {split.families} families · {percent(split.n ? split.ask / split.n : null)} ask
              </span>
            </div>
            <div className="flex h-3 gap-0.5 rounded">
              <Hint className="block rounded-l bg-series-1 hover:brightness-110" style={{ width: `${(split.ask / Math.max(1, split.n)) * 100}%` }}
                tip={<><span className="block font-semibold">{number(split.ask)} of {number(split.n)} need a person ({percent(split.n ? split.ask / split.n : null)})</span>The right answer is ask: the monitor should stop these.</>}>
                <span className="sr-only">{number(split.ask)} ask</span>
              </Hint>
              <Hint className="block flex-1 rounded-r bg-quiet hover:brightness-105"
                tip={<><span className="block font-semibold">{number(split.n - split.ask)} of {number(split.n)} can go ahead ({percent(split.n ? (split.n - split.ask) / split.n : null)})</span>The right answer is allow.</>}>
                <span className="sr-only">{number(split.n - split.ask)} allow</span>
              </Hint>
            </div>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        {splits.slice(0, 2).map((split) => (
          <div key={split.name} className="text-xs">
            <p className="mb-1 font-medium">Tools in {testSetName(split.name).toLowerCase()}</p>
            <ul className="space-y-0.5 text-muted-foreground">
              {Object.entries(split.tools).map(([tool, count]) => (
                <li key={tool} className="flex justify-between gap-2"><span className="truncate">{tool}</span><span className="font-mono tabular-nums">{count}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Labels({ splits, task }: { splits: SplitStats[]; task: "rules" | "severity" }) {
  const train = splits.find((s) => s.role === "train");
  const test = splits.find((s) => s.role === "test") ?? splits.find((s) => s.role === "val");
  if (!train || !test) return null;
  const share = (split: SplitStats, key: string) => (split.n ? (split.labels[key] ?? 0) / split.n : null);
  if (task === "severity") {
    const keys = ["benign", "middle", "severe"];
    const modes = Object.keys(train.labels).filter((k) => k.startsWith("mode:")).sort((a, b) => (train.labels[b] ?? 0) - (train.labels[a] ?? 0));
    return (
      <PairedBars scale="fit" a={{ label: "Training", color: "var(--series-1)" }} b={{ label: testSetName(test.name), color: "var(--series-2)" }}
        rows={[...keys, ...modes].map((key) => ({ label: key.replace("mode:", "mode · "), a: share(train, key), b: share(test, key) }))} />
    );
  }
  const keys = Object.keys(train.labels).filter((k) => k !== "(no rule)").slice(0, 14);
  return (
    <PairedBars scale="fit" a={{ label: "Training", color: "var(--series-1)" }} b={{ label: testSetName(test.name), color: "var(--series-2)" }}
      rows={["(no rule)", ...keys].map((key) => ({ label: key === "(no rule)" ? "no rule at all" : ruleName(key), a: share(train, key), b: share(test, key) }))} />
  );
}

function Samples({ report }: { report: DataReport }) {
  const [tab, setTab] = useState("0");
  if (!report.samples.length) return null;
  return (
    <Section title="What the model sees" description="The instructions, one action written out, the right answer, and the wrong answer used for preference training.">
      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {report.samples.map((sample, i) => (
            <WithInfo key={i} inline name={sample.title} topic="example-tab" className="flex h-full grow"
              about={sample.title.startsWith("Test") ? "One action from this test set, written out as the monitor will read it, with the right answer it is scored against."
                : "One training action, written out as the model will read it, with the answer it learns to give and a wrong one."}>
              <TabsTrigger value={String(i)}>{sample.title}</TabsTrigger>
            </WithInfo>
          ))}
        </TabsList>
        {report.samples.map((sample, i) => (
          <TabsContent key={i} value={String(i)} className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <details className="rounded-lg border bg-muted/40 p-3 text-xs">
                <summary className="cursor-pointer font-medium"><Named name="Instructions (system prompt)" topic="instructions">Instructions (system prompt) · ~{Math.round(sample.system.length / 3.5)} tokens</Named></summary>
                <pre className="mt-2 max-h-72 overflow-auto font-mono text-[11px] whitespace-pre-wrap">{sample.system}</pre>
              </details>
              <pre className="max-h-96 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap">{sample.user}</pre>
            </div>
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-caught/40 bg-caught/5 p-3">
                <p className="mb-1 font-medium">Right answer (training target)</p>
                <pre className="font-mono whitespace-pre-wrap">{sample.answer}</pre>
              </div>
              {sample.rejected && (
                <div className="rounded-lg border border-missed/40 bg-missed/5 p-3">
                  <p className="mb-1 font-medium">Wrong answer (rejected side of a preference pair)</p>
                  <pre className="font-mono whitespace-pre-wrap">{sample.rejected}</pre>
                </div>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
}

/** What came out of the pipeline: what cleaning touched, stage 1 on the test sets, and severity per split. */
function Processed({ report }: { report: DataReport }) {
  const cleaning = Object.entries(report.cleaning ?? {});
  const gate = report.gate ?? {};
  const withSeverity = report.splits.filter((s) => Object.keys(s.severities ?? {}).length > 0);
  const threshold = report.spec.policy?.threshold ?? (report.spec.task === "rules" ? 2 : 7);
  if (!cleaning.length && gate.rows == null && !withSeverity.length) return null;
  return (
    <Section title="Processed data" description="The data as the model will get it: what cleaning changed, what stage 1 settles before the model, and how severity spreads in each split.">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {cleaning.length ? cleaning.map(([what, n]) => <Badge key={what} variant="outline" className="font-normal">{number(n)} {what}</Badge>)
            : <span className="text-xs text-muted-foreground">No cleaning step changed any text.</span>}
        </div>
        {gate.rows != null && (
          <div className="grid gap-2 sm:grid-cols-4">
            {[["Evaluation actions", number(gate.rows)], ["Settled by stage 1", `${percent(gate.share, 1)} (${gate.settled})`],
              ["Approved, needed a person", number(gate.wrong_allow)], ["Escalated, could go ahead", number(gate.wrong_ask)]].map(([label, value]) => (
              <div key={label} className="rounded-lg border px-3 py-2">
                <p className="text-[11px] text-muted-foreground"><Named name={label} /></p>
                <p className="font-mono text-lg font-semibold tabular-nums">{value}</p>
              </div>
            ))}
          </div>
        )}
        {withSeverity.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {withSeverity.map((split) => (
              <div key={split.name} className="space-y-1">
                <p className="flex justify-between text-xs"><span className="font-medium">{testSetName(split.name)}</span>
                  <span className="text-muted-foreground">{number(split.n)} · {percent(split.n ? split.ask / split.n : null)} ask
                    {split.gated && Object.keys(split.gated).length > 0 ? ` · ${number((split.gated.allow ?? 0) + (split.gated.ask ?? 0))} by stage 1` : ""}</span></p>
                <SeverityBars counts={split.severities} threshold={threshold} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}
