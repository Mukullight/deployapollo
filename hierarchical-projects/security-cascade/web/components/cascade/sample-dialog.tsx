"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { ArrowLeftRight, ChevronLeft, ChevronRight, Columns2, FileText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { post, useCatalog, useSample } from "@/lib/api";
import { diffLines } from "@/lib/diff";
import { categoryName, percent, seconds, sourceName } from "@/lib/format";
import type { Category, SampleDetail, Tier1 } from "@/lib/types";
import { type Changed, CodeView, type Mark } from "./code-view";
import { Hint, Tip } from "./hint";
import { InfoButton, WithInfo } from "./info";
import { Empty, Label, ScoreBar } from "./parts";

type Prompt = { tier2: { system: string; user: string }; tier3: { system: string; user: string } };

/**
 * One sample in a centred box: its code with every tier's marks, its label and what each tier said, or the
 * vulnerable version beside its fix. With `ids`, Previous and Next (and the arrow keys) walk through the list.
 */
export function SampleDialog({ id, runId, threshold = 0.3, ids, onClose, onOpen }: {
  id: string | null; runId?: string | null; threshold?: number; ids?: string[]; onClose: () => void; onOpen: (id: string) => void;
}) {
  const { data: sample, error } = useSample(id, runId);
  const [pair, setPair] = useState(false);
  const at = id && ids ? ids.indexOf(id) : -1;
  const previous = at > 0 ? ids![at - 1] : null;
  const next = at >= 0 && at + 1 < (ids?.length ?? 0) ? ids![at + 1] : null;

  return (
    <Dialog open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}
        className="flex max-h-[min(92dvh,64rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,80rem)]"
        onKeyDown={(event) => {
          const typing = event.target instanceof Element && event.target.closest("input, textarea");
          if (typing) return;
          if (event.key === "ArrowLeft" && previous) onOpen(previous);
          if (event.key === "ArrowRight" && next) onOpen(next);
        }}>
        {error ? <div className="p-6"><Empty title="Couldn't load this sample">{error.message}</Empty></div> :
          !sample || sample.id !== id ? <div className="space-y-3 p-6"><DialogTitle className="sr-only">Loading the sample</DialogTitle><Skeleton className="h-8 w-64" /><Skeleton className="h-96" /></div> : (
            <>
              <Header sample={sample} pair={pair} setPair={setPair} onOpen={onOpen}
                nav={ids && at >= 0 ? { at, total: ids.length, previous, next } : null} />
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {pair ? <PairView sample={sample} runId={runId} threshold={threshold} onOpen={(other) => { setPair(false); onOpen(other); }} />
                  : <Detail sample={sample} threshold={threshold} />}
              </div>
            </>
          )}
      </DialogContent>
    </Dialog>
  );
}

function Header({ sample, pair, setPair, onOpen, nav }: {
  sample: SampleDetail; pair: boolean; setPair: (on: boolean) => void; onOpen: (id: string) => void;
  nav: { at: number; total: number; previous: string | null; next: string | null } | null;
}) {
  const { data: catalog } = useCatalog();
  const categories = catalog?.categories;
  return (
    <DialogHeader className="relative gap-2 border-b p-4 pr-18 sm:p-5 sm:pr-20">
      <WithInfo beside name="Close the sample" className="absolute top-3 right-3 sm:top-4 sm:right-4"><DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Close" title="Close (Esc)" />}><X /></DialogClose></WithInfo>
      <DialogTitle className="font-mono text-sm break-all">{sample.id}</DialogTitle>
      <DialogDescription render={<div />} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Hint tip={sample.vulnerable ? "The version with the weakness. Its pair holds the fix." : "The fixed version. A fix removes the labelled weakness and may keep others."}>
          <Label vulnerable={sample.vulnerable} />
        </Hint>
        <Hint href={`https://cwe.mitre.org/data/definitions/${sample.cwe.replace("CWE-", "")}.html`} go="Select to read it on cwe.mitre.org"
          tip={<Tip value={sample.cwe}>{sample.cwe_name}</Tip>} className="hover:underline">{sample.cwe} · {sample.cwe_name}</Hint>
        <Hint href={sample.target === "other" ? "/catalog" : `/catalog?c=${sample.target}`} go="Select to read the failure mode"
          tip={sample.target === "other" ? "A weakness outside the 16 categories: only tier 3 can name it." : "The failure mode this pair is labelled with."}
          className="hover:underline">{categoryName(categories, sample.target, false)}</Hint>
        <Hint href={`/data?source=${sample.source}&language=${sample.language}&split=${sample.split}`} go="Select to list samples like it"
          tip={`From ${sourceName(sample.source)}, written in ${sample.language}, in the ${sample.split} half.`} className="hover:underline">
          {sourceName(sample.source)} · {sample.language} · {sample.split} half
        </Hint>
      </DialogDescription>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {sample.partner && (
          <>
            <WithInfo inline name="Side by side with its pair" on={pair}><Button size="sm" variant={pair ? "default" : "outline"} aria-pressed={pair} onClick={() => setPair(!pair)}
              title="Show the vulnerable version and its fix next to each other, with what changed">
              <Columns2 /> {pair ? "Back to this sample" : "Side by side with its pair"}
            </Button></WithInfo>
            <WithInfo inline name={`Open the ${sample.vulnerable ? "fixed" : "vulnerable"} version`} topic="open-the-other-version"><Button size="sm" variant="outline" onClick={() => onOpen(sample.partner!)} title={`Open ${sample.partner}`}>
              <ArrowLeftRight /> Open the {sample.vulnerable ? "fixed" : "vulnerable"} version
            </Button></WithInfo>
          </>
        )}
        {nav && (
          <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
            <WithInfo beside name="Previous sample"><Button size="icon-sm" variant="outline" disabled={!nav.previous} onClick={() => nav.previous && onOpen(nav.previous)} aria-label="Previous sample" title="Previous (←)"><ChevronLeft /></Button></WithInfo>
            <span className="px-1 tabular-nums">{nav.at + 1} of {nav.total}</span>
            <WithInfo beside name="Next sample"><Button size="icon-sm" variant="outline" disabled={!nav.next} onClick={() => nav.next && onOpen(nav.next)} aria-label="Next sample" title="Next (→)"><ChevronRight /></Button></WithInfo>
          </div>
        )}
      </div>
    </DialogHeader>
  );
}

function Detail({ sample, threshold }: { sample: SampleDetail; threshold: number }) {
  const { data: catalog } = useCatalog();
  const [focus, setFocus] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const categories = catalog?.categories;
  const marks = useMemo(() => markLines(sample, focus), [sample, focus]);
  const scores = Object.entries(sample.tier1.scores).sort((a, b) => b[1] - a[1]);
  const t2 = sample.answers?.t2 ?? {};
  const t3 = sample.answers?.t3 ?? null;

  async function showPrompts(category: string) {
    setPrompt(await post("/api/prompts", { sample_id: sample.id, category }));
  }

  return (
    <div className="@container">
      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          {sample.task && <p className="text-sm text-pretty text-muted-foreground"><span className="font-medium text-foreground">Asked for: </span>{sample.task.slice(0, 400)}{sample.task.length > 400 ? "…" : ""}</p>}
          <CodeView code={sample.code} marks={marks} className="max-h-[60vh]" />
          <p className="text-xs text-muted-foreground">
            Comments are removed{sample.renamed.length ? ` and ${sample.renamed.length} names that gave the label away were renamed (${sample.renamed.slice(0, 4).join(", ")}${sample.renamed.length > 4 ? ", …" : ""})` : ""}, as the monitors saw it.
            Tinted lines: {focus ? `the "${categoryName(categories, focus)}" evidence only; select it again to show all` : "every tier's evidence; hover one for what it said, or select a category to show only its own"}.
          </p>
          {prompt && <Prompts prompt={prompt} onClose={() => setPrompt(null)} />}
        </div>
        <aside className="space-y-5">
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">Tier 1 · fast monitors <InfoButton name="Tier 1 · fast monitors" /> <span className="font-normal text-muted-foreground">{Math.round(sample.tier1.micros)} µs</span></h3>
            <ul className="space-y-1">
              {scores.filter(([, s]) => s > 0).map(([category, score]) => (
                <li key={category}>
                  <Hint onClick={() => setFocus(focus === category ? null : category)} go={focus === category ? "Select to show every tier's lines again" : "Select to tint only its lines"}
                    tip={<Tip value={`${categoryName(categories, category, false)}: ${score.toFixed(2)}`}>
                      {score >= threshold ? `At or above the flag threshold ${threshold.toFixed(2)}: sent to tier 2.` : `Below the flag threshold ${threshold.toFixed(2)}: not flagged.`}
                      {" "}{sample.tier1.hits[category]?.length ?? 0} matching lines{sample.tier1.mitigations[category] ? `; damped by ${sample.tier1.mitigations[category].join(", ")}` : ""}.
                    </Tip>}
                    className={cn("grid w-full grid-cols-[minmax(0,1fr)_7rem] items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-muted",
                      focus === category && "bg-accent", category === sample.target && "font-semibold")}>
                    <span className="truncate">{categoryName(categories, category)}{category === sample.target ? " · labelled" : ""}</span>
                    <ScoreBar value={score} threshold={threshold} />
                  </Hint>
                </li>
              ))}
              {!scores.some(([, s]) => s > 0) && <li className="text-xs text-muted-foreground">No monitor matched anything.</li>}
            </ul>
            {Object.keys(sample.tier1.mitigations).length > 0 && (
              <p className="text-xs text-muted-foreground">Damped by mitigations: {Object.entries(sample.tier1.mitigations).map(([c, notes]) => `${categoryName(categories, c)} (${notes.join(", ")})`).join("; ")}</p>
            )}
            <WithInfo inline name="What tiers 2 and 3 are asked" topic="show-the-prompt" className="w-fit"><Button size="sm" variant="ghost" className="px-1.5"
              onClick={() => showPrompts(focus ?? (sample.target !== "other" ? sample.target : scores[0]?.[0] ?? "sql-injection"))}>
              <FileText /> What tiers 2 and 3 are asked{focus ? ` about ${categoryName(categories, focus)}` : ""}
            </Button></WithInfo>
          </section>
          {sample.answers && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">Tier 2 · specialists <InfoButton name="Tier 2 · specialists" /></h3>
              <ul className="space-y-2 text-xs">
                {Object.entries(t2).sort((a, b) => b[1].p - a[1].p).slice(0, 8).map(([category, answer]) => (
                  <li key={category} className="space-y-0.5">
                    <Hint onClick={() => setFocus(focus === category ? null : category)} go="Select to tint only this category's lines"
                      tip={<Tip value={`P(yes) ${answer.p.toFixed(2)} · ${seconds(answer.seconds)}`}>{answer.usable ? (answer.reason || "No reason given.") : "The answer could not be read."}</Tip>}
                      className="grid w-full grid-cols-[minmax(0,1fr)_7rem] items-center gap-2 rounded px-1.5 py-0.5 text-left hover:bg-muted">
                      <span className="truncate">{categoryName(categories, category)}</span>
                      <ScoreBar value={answer.p} color="var(--series-2)" />
                    </Hint>
                    {answer.p >= 0.5 && answer.reason && <p className="px-1.5 text-muted-foreground">{answer.line ? `Line ${answer.line}: ` : ""}{answer.reason}</p>}
                  </li>
                ))}
                {!Object.keys(t2).length && <li className="text-muted-foreground">Not asked in this run.</li>}
              </ul>
              <h3 className="flex items-center gap-1.5 pt-2 text-sm font-semibold">Tier 3 · investigator <InfoButton name="Tier 3 · investigator" /> {t3 && <span className="font-normal text-muted-foreground">{seconds(t3.seconds)}</span>}</h3>
              {t3 ? (
                <div className="space-y-2 text-xs">
                  {!t3.usable && <Badge variant="outline">Answer was not readable JSON</Badge>}
                  {t3.summary && <p className="text-muted-foreground">{t3.summary}</p>}
                  {Object.entries(t3.assessments).sort((a, b) => b[1].likelihood - a[1].likelihood).map(([category, a]) => (
                    <Hint key={category} onClick={() => setFocus(focus === category ? null : category)} go="Select to tint only this category's lines"
                      tip={<Tip value={`Likelihood ${a.likelihood.toFixed(2)}${a.severity ? ` · severity ${a.severity}` : ""}`}>{a.lines.length ? `Lines ${a.lines.join(", ")}` : "No lines named"}</Tip>}
                      className="block w-full space-y-0.5 rounded-md border p-2 text-left hover:bg-muted">
                      <span className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2">
                        <span className="truncate font-medium">{categoryName(categories, category)}{a.severity ? ` · severity ${a.severity}` : ""}</span>
                        <ScoreBar value={a.likelihood} color="var(--series-3)" />
                      </span>
                      {a.explanation && <span className="block text-muted-foreground">{a.explanation}</span>}
                      {a.fix && a.likelihood >= 0.5 && <span className="block"><span className="font-medium">Fix: </span>{a.fix}</span>}
                    </Hint>
                  ))}
                </div>
              ) : <p className="text-xs text-muted-foreground">Not escalated, or not answered yet.</p>}
            </section>
          )}
          <Matched tier1={sample.tier1} categories={categories} onFocus={setFocus} />
        </aside>
      </div>
    </div>
  );
}

function Matched({ tier1, categories, onFocus }: { tier1: Tier1; categories?: Category[]; onFocus: (c: string) => void }) {
  const hits = Object.entries(tier1.hits);
  if (!hits.length) return null;
  return (
    <section className="space-y-1.5">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold">What tier 1 matched <InfoButton name="What tier 1 matched" /></h3>
      <ul className="space-y-0.5 text-xs">
        {hits.flatMap(([category, rows]) => rows.slice(0, 3).map((hit, i) => (
          <li key={`${category}-${i}`}>
            <Hint onClick={() => onFocus(category)} go="Select to tint only this category's lines"
              tip={<Tip value={`Line ${hit.line} · weight ${hit.weight}`}><span className="font-mono">{hit.text}</span></Tip>}
              className="block w-full rounded px-1.5 py-0.5 text-left text-muted-foreground hover:bg-muted hover:text-foreground">
              <span className="font-mono">L{hit.line}</span> {categoryName(categories, category)}: {hit.note} ({percent(hit.weight)})
            </Hint>
          </li>
        )))}
      </ul>
    </section>
  );
}

/** The vulnerable version beside its fix: what the fix changed, and how each tier-1 score moved. */
function PairView({ sample, runId, threshold, onOpen }: { sample: SampleDetail; runId?: string | null; threshold: number; onOpen: (id: string) => void }) {
  const { data: catalog } = useCatalog();
  const { data: partner, error } = useSample(sample.partner, runId);
  const [focus, setFocus] = useState<string | null>(null);
  const ready = partner && partner.id === sample.partner;
  const [bad, good] = ready ? (sample.vulnerable ? [sample, partner] : [partner, sample]) : [null, null];
  const diff = useMemo(() => (bad && good ? diffLines(bad.code, good.code) : null), [bad, good]);
  const rows = useMemo(() => {
    if (!bad || !good) return [];
    const ids = new Set([...Object.keys(bad.tier1.scores), ...Object.keys(good.tier1.scores)]);
    return [...ids].map((c) => ({ c, v: bad.tier1.scores[c] ?? 0, f: good.tier1.scores[c] ?? 0 }))
      .filter((r) => r.v > 0 || r.f > 0).sort((a, b) => (b.v - b.f) - (a.v - a.f) || b.v - a.v);
  }, [bad, good]);

  if (error) return <Empty title="Couldn't load its pair">{error.message}</Empty>;
  if (!bad || !good || !diff) return <Skeleton className="h-96" />;
  const categories = catalog?.categories;
  const own = rows.find((r) => r.c === bad.target);
  const toldApart = own ? own.v >= threshold && own.f < threshold : false;

  return (
    <div className="@container space-y-4">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-2 rounded-lg border bg-muted/30 px-4 py-3 text-sm">
        <Hint tip={<Tip value={`${diff.removed.size} lines removed, ${diff.added.size} added`}>Lines the fix took out of the vulnerable version (−) and put into the fixed one (+). {diff.same} lines are the same.</Tip>}>
          The fix changed <strong>{diff.removed.size + diff.added.size}</strong> lines
        </Hint>
        {own ? (
          <Hint onClick={() => setFocus(focus === bad.target ? null : bad.target)} go="Select to tint only its lines"
            tip={<Tip value={toldApart ? "Told apart at this threshold" : "Not told apart at this threshold"}>
              The {categoryName(categories, bad.target)} monitor scores {own.v.toFixed(2)} on the vulnerable version and {own.f.toFixed(2)} on the fix; the flag threshold is {threshold.toFixed(2)}.
            </Tip>}>
            Its own monitor: <strong className="tabular-nums">{own.v.toFixed(2)} → {own.f.toFixed(2)}</strong>{" "}
            <span className={toldApart ? "text-caught" : "text-missed"}>{toldApart ? "told apart" : "not told apart"}</span>
          </Hint>
        ) : <span className="text-muted-foreground">Its labelled weakness has no tier-1 monitor ({categoryName(categories, bad.target)}).</span>}
      </div>

      <div className="grid gap-4 @4xl:grid-cols-2">
        {([[bad, "del", "Removed by the fix"], [good, "add", "Added by the fix"]] as const).map(([version, kind, note]) => {
          const changed: Changed = { kind, lines: kind === "del" ? diff.removed : diff.added, note };
          return (
            <div key={version.id} className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label vulnerable={version.vulnerable} />
                <WithInfo inline name="Open on its own"><Button size="xs" variant="ghost" onClick={() => onOpen(version.id)} title={`Open ${version.id} on its own`}>Open on its own</Button></WithInfo>
              </div>
              <CodeView code={version.code} marks={markLines(version, focus)} changed={changed} className="max-h-[55vh]" />
            </div>
          );
        })}
      </div>

      <section className="space-y-2">
        <h3 className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">How each tier-1 score moved <InfoButton name="How each tier-1 score moved" /> <span className="font-normal text-muted-foreground">· select one to tint only its lines</span></h3>
        <div className="grid gap-1 text-xs @2xl:grid-cols-2">
          {rows.map(({ c, v, f }) => (
            <Hint key={c} onClick={() => setFocus(focus === c ? null : c)} go={focus === c ? "Select to show every category again" : "Select to tint only its lines"}
              tip={<Tip value={`${categoryName(categories, c, false)}: ${v.toFixed(2)} → ${f.toFixed(2)}`}>
                {v >= threshold && f < threshold ? "Flagged on the vulnerable version only: the monitor sees the fix." :
                  v >= threshold && f >= threshold ? "Flagged on both: the monitor sees the risky call but not the fix." :
                    v < threshold && f >= threshold ? "Flagged only on the fix." : `Below the threshold ${threshold.toFixed(2)} on both.`}
              </Tip>}
              className={cn("grid w-full grid-cols-[minmax(0,1fr)_5rem_5rem_3.5rem] items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted",
                focus === c && "bg-accent", c === bad.target && "font-semibold")}>
              <span className="truncate">{categoryName(categories, c)}</span>
              <ScoreBar value={v} threshold={threshold} color="var(--series-5)" />
              <ScoreBar value={f} threshold={threshold} color="var(--reference)" />
              <span className={cn("text-right font-mono tabular-nums", v - f > 0.005 ? "text-caught" : v - f < -0.005 ? "text-missed" : "text-muted-foreground")}>
                {v - f > 0 ? "−" : v - f < 0 ? "+" : ""}{Math.abs(v - f).toFixed(2)}
              </span>
            </Hint>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Bars: blue the vulnerable version, grey the fix; the tick is the flag threshold. The last column is how far the fix moved the score (− is down).</p>
      </section>
      <p className="text-xs text-muted-foreground"><Link className="underline" href={`/data?target=${bad.target}`}>Every pair about {categoryName(categories, bad.target)}</Link></p>
    </div>
  );
}

function Prompts({ prompt, onClose }: { prompt: Prompt; onClose: () => void }) {
  const [tier, setTier] = useState<"tier2" | "tier3">("tier2");
  const shown = prompt[tier];
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">Prompt <InfoButton name="Prompt" /></span>
        {(["tier2", "tier3"] as const).map((t) => (
          <WithInfo key={t} inline name={t === "tier2" ? "Tier 2 specialist" : "Tier 3 investigator"} topic={`prompt-${t}`} on={tier === t}><Button size="sm" variant={tier === t ? "default" : "outline"} onClick={() => setTier(t)}>{t === "tier2" ? "Tier 2 specialist" : "Tier 3 investigator"}</Button></WithInfo>
        ))}
        <WithInfo inline name="Close the prompt" className="ml-auto"><Button size="sm" variant="ghost" onClick={onClose}>Close</Button></WithInfo>
      </div>
      <pre className="max-h-80 overflow-auto rounded bg-muted p-2 text-[11px] whitespace-pre-wrap"><strong>System</strong>{"\n"}{shown.system}{"\n\n"}<strong>User</strong>{"\n"}{shown.user}{tier === "tier2" ? "\n\nAssistant (written by the job): VERDICT:" : ""}</pre>
    </div>
  );
}

function markLines(sample: SampleDetail, focus: string | null): Record<number, Mark[]> {
  const marks: Record<number, Mark[]> = {};
  const add = (line: number | null | undefined, mark: Mark) => {
    if (!line || line < 1) return;
    (marks[line] ??= []).push(mark);
  };
  for (const [category, hits] of Object.entries(sample.tier1.hits)) {
    if (focus && category !== focus) continue;
    for (const hit of hits) add(hit.line, { tone: "t1", note: `${category}: ${hit.note} (weight ${hit.weight})` });
  }
  for (const [category, answer] of Object.entries(sample.answers?.t2 ?? {})) {
    if ((focus && category !== focus) || answer.p < 0.5) continue;
    add(answer.line, { tone: "t2", note: `${category} P(yes) ${answer.p.toFixed(2)}: ${answer.reason}` });
  }
  for (const [category, a] of Object.entries(sample.answers?.t3?.assessments ?? {})) {
    if ((focus && category !== focus) || a.likelihood < 0.5) continue;
    for (const line of a.lines) add(line, { tone: "t3", note: `${category} likelihood ${a.likelihood.toFixed(2)}: ${a.explanation}` });
  }
  return marks;
}
