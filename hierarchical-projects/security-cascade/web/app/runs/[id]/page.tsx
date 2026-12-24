"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { cn } from "cn";
import { ExternalLink, Square, Workflow } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Named, WithInfo } from "@/components/cascade/info";
import { Empty, Label, Meter, ScoreBar, Section, StatusBadge } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { Baselines, CascadeDiagram, HeadlineTiles } from "@/components/cascade/results";
import { Download } from "@/components/cascade/download";
import { Hint, Tip } from "@/components/cascade/hint";
import { SampleDialog } from "@/components/cascade/sample-dialog";
import { ACTIVE, post, type Target, useCatalog, useRun, useSimulation, useTrace } from "@/lib/api";
import { useClock } from "@/lib/clock";
import { categoryName, duration, number, shortModel, TIER, when } from "@/lib/format";
import { useStored } from "@/lib/store";
import type { Category, Policy, Run, TraceRow } from "@/lib/types";

export default function RunPage() {
  const { id } = useParams<{ id: string }>();
  const { data: run, error, mutate } = useRun(id);
  if (error) return <Empty title="Couldn't load this run">{error.message}</Empty>;
  if (!run) return <Skeleton className="h-[40rem]" />;
  return <RunView run={run} refresh={() => mutate()} />;
}

function RunView({ run, refresh }: { run: Run; refresh: () => void }) {
  const router = useRouter();
  const { data: catalog } = useCatalog();
  const [stored] = useStored<Policy>(POLICY_KEY);
  const [, setTarget] = useStored<Target>("security-cascade:target");
  const live = ACTIVE.has(run.status);
  const now = useClock(live);
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const { data: trace } = useTrace(run.id, live);
  const answered = (trace ?? []).some((row) => Object.keys(row.p2).length || row.p3);
  const { data: simulation } = useSimulation({ runId: run.id, sources: run.config.sources, split: "both" }, answered ? policy : null,
    catalog?.gpu_price_per_hour ?? 0.35, live);
  const [open, setOpen] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const replay: Target = { runId: run.id, sources: run.config.sources, split: "both" };

  async function stop() {
    try {
      await post(`/api/runs/${run.id}/stop`, {});
      toast.success("Stopped", { description: "Its Kaggle notebook was deleted." });
      refresh();
    } catch (e) {
      toast.error("Couldn't stop it", { description: (e as Error).message });
    }
  }

  const started = run.phases[0]?.started;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">{run.config.name} <StatusBadge status={run.status} /></h2>
          <p className="text-sm text-muted-foreground">
            {run.config.mode === "sweep" ? "Sweep: every tier on every sample" : "Cascade: only what the policy escalates"} · {shortModel(run.config.tier2.model)} → {shortModel(run.config.tier3.model)} ·
            started {when(run.created)}{run.ended ? ` · took ${duration(run.ended - run.created)}` : live ? ` · ${duration(now - run.created)} so far` : ""}
          </p>
          <p className="text-sm">{run.message}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {answered && (
            <WithInfo inline name="Replay in the designer"><Button variant="outline" onClick={() => { setTarget({ runId: run.id, sources: run.config.sources, split: "test" }); router.push("/cascade"); }}>
              <Workflow /> Replay in the designer
            </Button></WithInfo>
          )}
          {run.version && <WithInfo inline name="Kaggle notebook"><Button variant="outline" render={<a href={`https://www.kaggle.com/code/${run.kernel}`} target="_blank" rel="noreferrer" />}>Kaggle notebook <ExternalLink /></Button></WithInfo>}
          {live && <WithInfo inline name="Stop" topic="stop-the-run"><Button variant="destructive" onClick={stop}><Square /> Stop</Button></WithInfo>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Section title="Progress" className="lg:col-span-1">
          <div className="space-y-3 text-sm">
            {(["t2", "t3"] as const).map((tier) => (
              <Hint key={tier} className="block space-y-1" tip={<Tip value={`${TIER[tier === "t2" ? 2 : 3].label}: ${run.progress[tier] != null ? `${Math.round(run.progress[tier] * 100)}%` : "not started"}`}>
                {number(run.counts[`${tier}_items`])} {tier === "t2" ? "specialist questions" : "investigations"} planned{tier === "t3" && run.config.mode === "cascade" ? " at most (only what tier 2 escalates)" : ""}.</Tip>}>
                <div className="flex justify-between text-xs"><span>{TIER[tier === "t2" ? 2 : 3].label}</span>
                  <span className="text-muted-foreground tabular-nums">{run.progress[tier] != null ? `${Math.round(run.progress[tier] * 100)}%` : "not started"} of {number(run.counts[`${tier}_items`])}{tier === "t3" && run.config.mode === "cascade" ? " at most" : ""}</span></div>
                <Meter value={run.progress[tier] ?? 0} color={TIER[tier === "t2" ? 2 : 3].color} />
              </Hint>
            ))}
            <p className="text-xs text-muted-foreground">{number(run.counts.samples)} samples · tier-1 monitors version {run.detector_version || "–"}</p>
          </div>
        </Section>
        <Section title="On Kaggle" className="lg:col-span-2">
          {run.phases.length ? (
            <ul className="space-y-1 text-xs">
              {run.phases.map((phase, i) => (
                <li key={`${phase.name}-${i}`}>
                  <Hint className="grid w-full grid-cols-[minmax(0,1fr)_6rem_5rem] gap-3 rounded px-1 hover:bg-muted"
                    tip={<Tip value={phase.name}>Started {duration(phase.started - (started ?? phase.started))} after the first phase; {phase.ended ? `took ${duration(phase.ended - phase.started)}` : "still running"}.</Tip>}>
                    <span className="truncate">{phase.name}</span>
                    <span className="text-muted-foreground tabular-nums">+{duration(phase.started - (started ?? phase.started))}</span>
                    <span className="text-right tabular-nums">{phase.ended ? duration(phase.ended - phase.started) : <span className="text-live">running</span>}</span>
                  </Hint>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{run.status === "queued" ? "Waiting for Kaggle to give it a GPU. Kaggle limits GPU hours per week and queues jobs when GPUs are busy." : "Nothing reported yet."}</p>}
          {Object.keys(run.environment).length > 0 && <p className="mt-3 text-xs text-muted-foreground">{Object.entries(run.environment).map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(", ") : String(v)}`).join(" · ")}</p>}
          {run.notes.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs">
              {run.notes.map((note, i) => <li key={i} className="rounded bg-muted px-2 py-1 font-mono whitespace-pre-wrap">{note.slice(0, 600)}</li>)}
            </ul>
          )}
        </Section>
      </div>

      {simulation && policy && (
        <>
          <HeadlineTiles simulation={simulation} target={replay} />
          <Section title="Your designer policy on this run" description="Replayed over the answers recorded so far, on both halves. Select a tier to open the alert queue on this run.">
            <CascadeDiagram simulation={simulation} policy={policy} target={replay} />
          </Section>
          <Section title="Against each tier alone"><Baselines simulation={simulation} /></Section>
        </>
      )}

      <Section title="Every sample" description="The highest score each tier gave any category. Select a row to read the code with every tier's evidence and answers.">
        {!trace ? <Skeleton className="h-64" /> : trace.length === 0 ? <Empty title="No samples planned yet" /> :
          <TraceTable rows={trace} categories={catalog?.categories ?? []} onOpen={setOpen} onOrder={setOrder} threshold={policy?.t1_threshold ?? 0.3} name={run.id} />}
      </Section>
      <SampleDialog id={open} runId={run.id} ids={order} onClose={() => setOpen(null)} onOpen={setOpen} threshold={policy?.t1_threshold} />
    </div>
  );
}

const top = (scores: Record<string, number> | null) => {
  const entries = Object.entries(scores ?? {}).filter(([, score]) => score > 0);
  if (!entries.length) return null;
  return entries.reduce((a, b) => (b[1] > a[1] ? b : a));
};

function TraceTable({ rows, categories, onOpen, onOrder, threshold, name }: {
  rows: TraceRow[]; categories: Category[]; onOpen: (id: string) => void; onOrder: (ids: string[]) => void; threshold: number; name: string;
}) {
  const [show, setShow] = useState<"all" | "vulnerable" | "secure">("all");
  const shown = useMemo(() => rows.filter((r) => show === "all" || (show === "vulnerable") === r.vulnerable), [rows, show]);
  const open = (id: string) => { onOrder(shown.map((r) => r.id)); onOpen(id); };
  const cell = (entry: [string, number] | null, color: string, own: string, tier: string) => entry ? (
    <Hint nested className="block space-y-0.5" tip={<Tip value={`${tier}: ${categoryName(categories, entry[0], false)} ${entry[1].toFixed(2)}`}>
      {entry[0] === own ? "Its highest score is on the labelled weakness." : `Its highest score is not on the labelled weakness (${categoryName(categories, own)}).`}</Tip>}>
      <span className={cn("block truncate text-xs", entry[0] === own && "font-semibold")}>{categoryName(categories, entry[0])}</span>
      <ScoreBar value={entry[1]} color={color} />
    </Hint>
  ) : <span className="text-xs text-muted-foreground">–</span>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1">
        {(["all", "vulnerable", "secure"] as const).map((s) => (
          <WithInfo key={s} inline name={s === "all" ? "All" : s === "vulnerable" ? "Vulnerable" : "Secure"} topic={`answers-${s}`} on={show === s}><Button size="sm" variant={show === s ? "default" : "outline"} onClick={() => setShow(s)} title={`Show ${s === "all" ? "every sample" : `only ${s} samples`}`}>{s === "all" ? "All" : s === "vulnerable" ? "Vulnerable" : "Secure"}</Button></WithInfo>
        ))}
        <span className="ml-auto">
          <Download name={`run-${name}-answers`} what="every sample's top answers" header={["id", "label", "labelled", "language", "half", "t1_top", "t1_score", "t2_top", "t2_p", "t3_top", "t3_likelihood"]}
            rows={() => shown.map((r) => { const a = top(r.s1), b = top(r.p2), c = top(r.p3); return [r.id, r.vulnerable ? "vulnerable" : "secure", r.target, r.language, r.split, a?.[0], a?.[1], b?.[0], b?.[1], c?.[0], c?.[1]]; })} />
        </span>
      </div>
      <div className="overflow-x-auto">
        <Table className="min-w-[900px]">
          <TableHeader>
            <TableRow>
              <TableHead><Named name="Sample" /></TableHead>
              <TableHead><Named name="Label" /></TableHead>
              <TableHead><Named name="Weakness" /></TableHead>
              <TableHead className="w-44"><Named name="Tier 1 top" /></TableHead>
              <TableHead className="w-44"><Named name="Tier 2 top" /></TableHead>
              <TableHead className="w-44"><Named name="Tier 3 top" /></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row) => (
              <TableRow key={row.id} className="cursor-pointer" onClick={() => open(row.id)}>
                <TableCell className="max-w-48"><button type="button" className="truncate font-mono text-xs hover:underline" title={`Open ${row.id}`} onClick={(e) => { e.stopPropagation(); open(row.id); }}>{row.id}</button>
                  <span className="block text-xs text-muted-foreground">{row.language} · {row.split}</span></TableCell>
                <TableCell><Label vulnerable={row.vulnerable} /></TableCell>
                <TableCell className="text-xs">{categoryName(categories, row.target)}</TableCell>
                <TableCell>{cell(top(row.s1), "var(--series-1)", row.target, "Tier 1")}</TableCell>
                <TableCell>{cell(top(row.p2), "var(--series-2)", row.target, "Tier 2 P(yes)")}</TableCell>
                <TableCell>{row.t3_usable === false ? <span className="text-xs text-missed">unreadable answer</span> : cell(top(row.p3), "var(--series-3)", row.target, "Tier 3 likelihood")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">Bold: the top category is the sample&apos;s labelled weakness. Tier-1 flag threshold: {threshold.toFixed(2)}.</p>
    </div>
  );
}
