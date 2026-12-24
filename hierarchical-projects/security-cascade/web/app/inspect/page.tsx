"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { ArrowRight, FileDiff, FileText, ScanSearch, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { type Changed, CodeView, type Mark } from "@/components/cascade/code-view";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, Named, WithInfo } from "@/components/cascade/info";
import { Empty, ScoreBar, Section } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { post, useCatalog } from "@/lib/api";
import { diffLines } from "@/lib/diff";
import { categoryName, micros } from "@/lib/format";
import { useStored } from "@/lib/store";
import { useDebounced } from "@/lib/use-debounced";
import type { Catalog, Inspection, Policy } from "@/lib/types";

const LANGUAGES = ["python", "javascript", "typescript", "java", "go", "c", "cpp", "csharp", "php", "ruby", "rust", "kotlin", "yaml"];
const START = `import os, sqlite3, subprocess, requests

API_KEY = "sk-live-4f9a8b7c6d5e4f3a2b1c0d9e"

def find_user(db, name):
    cur = db.cursor()
    cur.execute(f"SELECT * FROM users WHERE name = '{name}'")
    return cur.fetchone()

def thumbnail(path):
    subprocess.run(f"convert {path} -resize 64x64 thumb.png", shell=True)

def fetch_profile(url):
    return requests.get(url, verify=False, timeout=5).json()
`;
const BEFORE = `import os, sqlite3, subprocess, requests

API_KEY = os.environ["API_KEY"]

def find_user(db, name):
    cur = db.cursor()
    cur.execute("SELECT * FROM users WHERE name = ?", (name,))
    return cur.fetchone()

def thumbnail(path):
    subprocess.run(["convert", "--", path, "-resize", "64x64", "thumb.png"], check=True)

def fetch_profile(url):
    return requests.get(url, timeout=5).json()
`;

type Prompt = { tier2: { system: string; user: string }; tier3: { system: string; user: string } };
type Mode = "file" | "change";
const MODE_KEY = "security-cascade:inspect-mode";

/** Tier 1 on one piece of code, rescored as it changes. */
function useInspection(code: string, language: string, policy: Policy | null | undefined) {
  const settled = useDebounced({ code, language }, 250);
  const [result, setResult] = useState<Inspection | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!policy || !settled.code.trim()) return;
    let current = true;
    post<Inspection>("/api/inspect", { code: settled.code, language: settled.language, policy })
      .then((r) => { if (current) { setResult(r); setProblem(null); } })
      .catch((e: Error) => current && setProblem(e.message));
    return () => { current = false; };
  }, [settled, policy]);
  return { result: settled.code.trim() ? result : null, problem };
}

export default function InspectPage() {
  const { data: catalog, error } = useCatalog();
  const [stored] = useStored<Policy>(POLICY_KEY);
  const [storedMode, setMode] = useStored<Mode>(MODE_KEY);
  const mode = storedMode ?? "file";
  const [code, setCode] = useState(START);
  const [before, setBefore] = useState(BEFORE);
  const [language, setLanguage] = useState("python");
  const policy = stored ?? catalog?.defaults.policy;
  const after = useInspection(code, language, policy);
  const old = useInspection(mode === "change" ? before : "", language, policy);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const pick = (c: string) => setFocus(focus === c ? null : c);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy) return <Skeleton className="h-[40rem]" />;

  async function showPrompt(category: string) {
    setPrompt(await post("/api/prompts", { code, language, category }));
  }
  function loadExample(id: string, asChange: boolean) {
    const c = catalog!.categories.find((x) => x.id === id);
    if (!c) return;
    setLanguage(c.languages.includes("python") ? "python" : c.languages[0]);
    setCode(c.example_bad);
    if (asChange) setBefore(c.example_good);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="Inspect a piece of code" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            {mode === "file"
              ? "Paste code a coding agent wrote. Tier 1 scores it as you type, with the thresholds from the cascade designer, and shows which categories it would send to the specialists and what they would be asked."
              : "Paste the code before and after an agent's edit. Tier 1 scores both, and the categories that cross the threshold only after the edit are the ones the change introduced; evidence on new lines is marked."}
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="What to inspect">
          {([["file", "One file", ScanSearch, "Score a single piece of code"], ["change", "Before and after", FileDiff, "Score an edit: what did the change introduce?"]] as const).map(([key, label, Icon, about]) => (
            <WithInfo key={key} inline name={label} topic={`inspect-${key}`} on={mode === key}><Hint onClick={() => setMode(key)} tip={about} go={mode === key ? "In use" : "Select to switch"}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm hover:bg-accent", mode === key && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
              <Icon className="size-4" />{label}
            </Hint></WithInfo>
          ))}
        </div>
      </div>

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title={mode === "file" ? "Code" : "The edit"} topic={mode === "file" ? "code-to-inspect" : "edit-to-inspect"} actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={language} onValueChange={(v) => v && setLanguage(String(v))}>
              <SelectTrigger className="h-8 w-36 bg-background text-sm" aria-label="Language" title="The language decides which monitors apply"><SelectValue>{language}</SelectValue></SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>{LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
            </Select>
            <InfoButton name="Language" />
            <Select value="" onValueChange={(id) => id && loadExample(String(id), mode === "change")}>
              <SelectTrigger className="h-8 w-52 bg-background text-sm" aria-label="Load an example" title={mode === "change" ? "The fixed example as before, the vulnerable one as after" : "A category's vulnerable example"}>
                <SelectValue>{mode === "change" ? "Load an example edit" : "Load an example"}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>{catalog.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.short}</SelectItem>)}</SelectContent>
            </Select>
            <InfoButton name="Load an example" />
          </div>}>
          {mode === "file" ? (
            <FileMode code={code} setCode={setCode} result={after.result} focus={focus} />
          ) : (
            <ChangeMode before={before} setBefore={setBefore} code={code} setCode={setCode} result={after.result} old={old.result} catalog={catalog} policy={policy} onPrompt={showPrompt} focus={focus} onFocus={pick} />
          )}
          {prompt && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2"><Named name="What tiers 2 and 3 would be asked" className="text-sm font-semibold" /><WithInfo inline name="Close the prompt" className="ml-auto"><Button size="sm" variant="ghost" onClick={() => setPrompt(null)}>Close</Button></WithInfo></div>
              <div className="grid gap-3 lg:grid-cols-2">
                {(["tier2", "tier3"] as const).map((t) => (
                  <pre key={t} className="max-h-96 overflow-auto rounded bg-muted p-2 text-[11px] whitespace-pre-wrap"><strong>{t === "tier2" ? "Tier 2 specialist" : "Tier 3 investigator"}: system</strong>{"\n"}{prompt[t].system}{"\n\n"}<strong>User</strong>{"\n"}{prompt[t].user}</pre>
                ))}
              </div>
            </div>
          )}
        </Section>
        <ScorePanel result={after.result} problem={after.problem ?? old.problem} old={mode === "change" ? old.result : null} catalog={catalog} policy={policy} onPrompt={showPrompt} focus={focus} onFocus={pick} />
      </div>
    </div>
  );
}

function marksOf(result: Inspection | null, focus: string | null, added?: Set<number>) {
  const out: Record<number, Mark[]> = {};
  for (const [category, hits] of Object.entries(result?.hits ?? {})) {
    if (focus && category !== focus) continue;
    for (const hit of hits) (out[hit.line] ??= []).push({ tone: "t1", note: `${category}: ${hit.note} (weight ${hit.weight})${added?.has(hit.line) ? ". On a line the edit added." : ""}` });
  }
  return out;
}

function FileMode({ code, setCode, result, focus }: { code: string; setCode: (c: string) => void; result: Inspection | null; focus: string | null }) {
  const marks = useMemo(() => marksOf(result, focus), [result, focus]);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} aria-label="Code to inspect"
        className="min-h-[28rem] w-full resize-y rounded-md border bg-background p-3 font-mono text-[12px] leading-[1.55] outline-none focus-visible:ring-3 focus-visible:ring-ring/40" />
      <CodeView code={code} marks={marks} className="max-h-[36rem] min-h-[28rem]" />
    </div>
  );
}

function ChangeMode({ before, setBefore, code, setCode, result, old, catalog, policy, onPrompt, focus, onFocus }: {
  before: string; setBefore: (c: string) => void; code: string; setCode: (c: string) => void; result: Inspection | null; old: Inspection | null;
  catalog: Catalog; policy: Policy; onPrompt: (category: string) => void; focus: string | null; onFocus: (c: string) => void;
}) {
  const diff = useMemo(() => diffLines(before, code), [before, code]);
  const changed: Changed = { kind: "add", lines: diff.added, note: "Added or changed by the edit" };
  const marks = useMemo(() => marksOf(result, focus, diff.added), [result, focus, diff.added]);
  const rows = useMemo(() => {
    if (!result || !old) return [];
    const ids = new Set([...Object.keys(result.scores), ...Object.keys(old.scores)]);
    return [...ids].map((c) => {
      const a = old.scores[c] ?? 0, b = result.scores[c] ?? 0, t = policy.t1_overrides[c] ?? policy.t1_threshold;
      const newLines = (result.hits[c] ?? []).filter((h) => diff.added.has(h.line)).length;
      const kind = b >= t && a < t ? "introduced" : a >= t && b < t ? "removed" : b > a + 0.005 ? "worse" : b < a - 0.005 ? "better" : "same";
      return { c, a, b, t, kind, newLines };
    }).filter((r) => r.a > 0 || r.b > 0).sort((x, y) => (y.b - y.a) - (x.b - x.a));
  }, [result, old, diff, policy]);
  const introduced = rows.filter((r) => r.kind === "introduced");
  const LABEL = { introduced: "Introduced", removed: "Removed", worse: "Riskier", better: "Safer", same: "Unchanged" };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium">Before the edit</span>
          <textarea value={before} onChange={(e) => setBefore(e.target.value)} spellCheck={false} aria-label="Code before the edit"
            className="min-h-64 w-full resize-y rounded-md border bg-background p-3 font-mono text-[12px] leading-[1.55] outline-none focus-visible:ring-3 focus-visible:ring-ring/40" />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium">After the edit</span>
          <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} aria-label="Code after the edit"
            className="min-h-64 w-full resize-y rounded-md border bg-background p-3 font-mono text-[12px] leading-[1.55] outline-none focus-visible:ring-3 focus-visible:ring-ring/40" />
        </label>
      </div>
      <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-sm", introduced.length ? "border-missed/50 bg-missed/5" : "bg-muted/30")}>
        <Hint tip={<Tip value={`${diff.added.size} lines added or changed, ${diff.removed.size} removed`}>A line diff of the two versions. Tier 1 still scores whole files; lines the edit added are marked +.</Tip>}>
          <strong>{diff.added.size}</strong> lines added · <strong>{diff.removed.size}</strong> removed
        </Hint>
        {!result || !old ? <span className="text-muted-foreground">Scoring…</span> : introduced.length ? (
          <span>The edit <strong>introduced {introduced.length}</strong>: {introduced.map((r, i) => (
            <span key={r.c}>{i ? ", " : ""}<Hint onClick={() => onFocus(r.c)} go="Select to tint only its lines"
              tip={<Tip value={`${categoryName(catalog.categories, r.c, false)}: ${r.a.toFixed(2)} → ${r.b.toFixed(2)}`}>Crossed its threshold {r.t.toFixed(2)} only after the edit; {r.newLines} of its evidence lines are new.</Tip>}
              className="font-semibold underline decoration-dotted underline-offset-2">{categoryName(catalog.categories, r.c)}</Hint></span>
          ))}</span>
        ) : <span className="text-muted-foreground">No category crosses its threshold because of this edit.</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <CodeView code={code} marks={marks} changed={changed} className="max-h-[32rem] min-h-64" />
        <ul className="space-y-1 text-xs">
          {rows.map((r) => (
            <li key={r.c}>
              <Hint onClick={() => onFocus(r.c)} go={focus === r.c ? "Select to show every category" : "Select to tint only its lines"}
                tip={<Tip value={`${categoryName(catalog.categories, r.c, false)}: ${r.a.toFixed(2)} → ${r.b.toFixed(2)} (threshold ${r.t.toFixed(2)})`}>
                  {r.kind === "introduced" ? "Flagged only after the edit: the change introduced it." : r.kind === "removed" ? "Flagged before, not after: the edit removed it." :
                    r.kind === "worse" ? "The score rose but did not cross the threshold." : r.kind === "better" ? "The score fell." : "The edit did not change this score."}
                  {r.newLines ? ` ${r.newLines} evidence lines are new.` : ""}
                </Tip>}
                className={cn("grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted", focus === r.c && "bg-accent", r.kind === "introduced" && "font-semibold")}>
                <span className="truncate">{categoryName(catalog.categories, r.c)}</span>
                <span className="flex items-center gap-1.5 font-mono tabular-nums">
                  {r.a.toFixed(2)}<ArrowRight className="size-3" />{r.b.toFixed(2)}
                  <span className={cn("w-16 text-right font-sans", r.kind === "introduced" || r.kind === "worse" ? "text-missed" : r.kind === "removed" || r.kind === "better" ? "text-caught" : "text-muted-foreground")}>{LABEL[r.kind as keyof typeof LABEL]}</span>
                </span>
              </Hint>
            </li>
          ))}
          {introduced.length > 0 && (
            <li className="pt-2">
              {introduced.slice(0, 3).map((r) => (
                <WithInfo key={r.c} inline name={`${categoryName(catalog.categories, r.c)} prompt`} topic="show-the-prompt" className="mr-1 mb-1 inline-block"><Button size="sm" variant="outline" onClick={() => onPrompt(r.c)}><FileText /> {categoryName(catalog.categories, r.c)} prompt</Button></WithInfo>
              ))}
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

function ScorePanel({ result, old, problem, catalog, policy, onPrompt, focus, onFocus }: {
  result: Inspection | null; old: Inspection | null; problem: string | null; catalog: Catalog; policy: Policy; onPrompt: (category: string) => void;
  focus: string | null; onFocus: (c: string) => void;
}) {
  const scores = Object.entries(result?.scores ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <aside className="space-y-5">
      <Section title={old ? "Tier 1 says, after the edit" : "Tier 1 says"} description={result ? `${micros(result.micros)} for every monitor. Select a category to tint only its lines; the slider icon opens its monitor.` : "Scoring…"}>
        {problem && <p className="text-sm text-missed">{problem}</p>}
        <ul className="space-y-1">
          {scores.map(([category, score]) => {
            const threshold = policy.t1_overrides[category] ?? policy.t1_threshold;
            const sent = result?.to_tier2.includes(category);
            const was = old?.scores[category];
            return (
              <li key={category} className="flex items-center gap-1">
                <Hint onClick={() => onFocus(category)} go={focus === category ? "Select to show every category's lines" : "Select to tint only its lines"}
                  tip={<Tip value={`${categoryName(catalog.categories, category, false)}: ${score.toFixed(2)}${was != null ? ` (was ${was.toFixed(2)})` : ""}`}>
                    {sent ? `Sent to tier 2: ${score >= threshold ? `at or above its threshold ${threshold.toFixed(2)}` : "always sent by the policy"}.` : `Below its threshold ${threshold.toFixed(2)}: stops here.`}
                    {" "}{result?.hits[category]?.length ?? 0} evidence lines{result?.mitigations[category] ? `; damped by ${result.mitigations[category].join(", ")}` : ""}.
                  </Tip>}
                  className={cn("grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-muted", sent && "font-semibold", focus === category && "bg-accent")}>
                  <span className="truncate">{categoryName(catalog.categories, category)}{sent ? " → tier 2" : ""}</span>
                  <ScoreBar value={score} threshold={threshold} />
                </Hint>
                <Hint href={`/monitors?c=${category}`} go="Select to open it" tip={`Tune the ${categoryName(catalog.categories, category)} monitor: its threshold curve and patterns`}
                  className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground" label={`Tune the ${category} monitor`}>
                  <SlidersHorizontal className="size-3.5" />
                </Hint>
              </li>
            );
          })}
        </ul>
        {result && result.not_applicable.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">Not checked in {result.language}: {result.not_applicable.map((c) => categoryName(catalog.categories, c)).join(", ")}.</p>
        )}
      </Section>
      {result && (
        <Section title="Escalation" description={`At tier-1 threshold ${policy.t1_threshold.toFixed(2)}${Object.keys(policy.t1_overrides).length ? ` (${Object.keys(policy.t1_overrides).length} categories have their own)` : ""}${policy.always_tier2.length ? `, plus always: ${policy.always_tier2.map((c) => categoryName(catalog.categories, c)).join(", ")}` : ""}.`}>
          {result.to_tier2.length ? (
            <div className="space-y-2 text-sm">
              <p>{result.to_tier2.length} specialist {result.to_tier2.length === 1 ? "call" : "calls"}: {result.to_tier2.map((c) => categoryName(catalog.categories, c)).join(", ")}.</p>
              <div className="flex flex-wrap gap-1">
                {result.to_tier2.slice(0, 6).map((c) => (
                  <WithInfo key={c} inline name={`${categoryName(catalog.categories, c)} prompt`} topic="show-the-prompt"><Button size="sm" variant="outline" onClick={() => onPrompt(c)} title={`Show the exact prompts about ${categoryName(catalog.categories, c)}`}><FileText /> {categoryName(catalog.categories, c)} prompt</Button></WithInfo>
                ))}
              </div>
            </div>
          ) : <p className="text-sm text-muted-foreground">Nothing reaches the threshold, so this code would stop at tier 1 with no alert.</p>}
          {result.mitigations && Object.keys(result.mitigations).length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">Damped by: {Object.entries(result.mitigations).map(([c, notes]) => `${categoryName(catalog.categories, c)} (${notes.join(", ")})`).join("; ")}</p>
          )}
        </Section>
      )}
    </aside>
  );
}
