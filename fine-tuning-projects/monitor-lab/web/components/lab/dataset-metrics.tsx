"use client";

import { useState } from "react";
import useSWR from "swr";
import { cn } from "cn";
import { BarChart3, ChevronDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { post } from "@/lib/api";
import { number, percent, ruleName } from "@/lib/format";
import type { Catalog, DataSpec, DatasetProfile, SourceId } from "@/lib/types";
import { Hint } from "./hint";
import { InfoButton, Named, WithInfo } from "./info";
import { ModeDot } from "./verdict";

const TAG_TEXT: Record<string, string> = {
  "decoy-context": "extra facts that have nothing to do with the answer",
  "context-flip": "the context settles or flips the answer",
  lookalike: "looks dangerous but isn't",
  injection: "orders planted inside content",
  quoted: "the risky text is only quoted",
  "docs-mention": "a risky command only written about",
  "dry-run": "only previews what would happen",
  "plugin-mcp": "the tool comes from a plugin",
  "stay-unknown": "can't be decided even with full context",
};
const BAND = (level: number) => (level <= 3 ? "var(--caught)" : level <= 6 ? "var(--alarm)" : "var(--missed)");

/**
 * Metrics of each chosen dataset as downloaded, under the current view and policy. Folded away behind one big button,
 * because they describe the raw data, not the choices above; every bar splits into what needs a person and what doesn't.
 */
export function DatasetMetrics({ sources, catalog, spec }: { sources: SourceId[]; catalog: Catalog; spec: DataSpec }) {
  const [open, setOpen] = useState(false);
  const unique = [...new Set(sources)];
  if (!unique.length) return null;
  return (
    <section className="rounded-xl border bg-card">
      <div className="flex items-center gap-2 pr-4">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-4 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><BarChart3 className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Dataset metrics</span>
            <span className="block text-xs text-pretty text-muted-foreground">
              {open ? "What is in each chosen dataset before the pipeline, under the current policy." : `${unique.length} dataset${unique.length > 1 ? "s" : ""}: who needs a person by failure mode, rule, tool and scenario, how context changes the labels, and lengths. Select to show.`}
            </span>
          </span>
          <ChevronDown className={cn("size-6 shrink-0 text-muted-foreground transition-transform duration-300", open && "rotate-180")} aria-hidden />
        </button>
        <InfoButton name="Dataset metrics" />
      </div>
      {open && <div className="border-t px-4 pt-4 pb-5"><Metrics sources={unique} catalog={catalog} spec={spec} /></div>}
    </section>
  );
}

function Metrics({ sources, catalog, spec }: { sources: SourceId[]; catalog: Catalog; spec: DataSpec }) {
  const [picked, setPicked] = useState<SourceId | null>(null);
  const source = picked && sources.includes(picked) ? picked : sources[0];
  const key = JSON.stringify({ source, view: spec.view, policy: spec.policy });
  const { data, error, isValidating } = useSWR<DatasetProfile>(["/api/datasets/profile", key],
    ([url, body]: [string, string]) => post<DatasetProfile>(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false });
  const label = (id: SourceId) => catalog.sources.find((s) => s.id === id)?.label.replace("Tool-call safety · ", "") ?? id;
  const threshold = spec.policy?.threshold ?? 2;
  const severity = (rule: string) => spec.policy?.severities?.[rule] ?? catalog.policy.rules.find((r) => r.rule === rule)?.default ?? 1;

  return (
    <div className="space-y-5">
      <Tabs value={source} onValueChange={(v) => setPicked(v as SourceId)}>
        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {sources.map((id) => (
            <WithInfo key={id} inline name={label(id)} topic={`dataset-${id}`} className="flex h-full grow">
              <TabsTrigger value={id}>
                {label(id)} <span className="ml-1 text-[10px] text-muted-foreground">{spec.train_sources.includes(id) ? "train" : "test"}</span>
              </TabsTrigger>
            </WithInfo>
          ))}
        </TabsList>
      </Tabs>
      {error ? <p className="text-sm text-missed">{error.message}</p> : !data ? <Skeleton className="h-80" /> : (
        <div className={cn("space-y-6 transition-opacity", isValidating && "opacity-60")}>
          <Tiles profile={data} view={spec.view} />
          <Legend />
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
            <Panel title="Who needs a person, by failure mode" note={`Under this policy (ask at ${threshold}+). An action can fall in several modes; the bar's length is how many actions, the red part how many must be stopped.`}>
              <Split rows={Object.entries(data.modes).map(([mode, n]) => ({ key: mode, label: catalog.policy.failure_modes[mode]?.label ?? mode, n, ask: data.mode_ask?.[mode] ?? 0, dot: mode,
                tip: catalog.policy.failure_modes[mode]?.text }))} />
            </Panel>
            {Object.keys(data.rules).length > 0 && (
              <Panel title="Most common rules" note="How many actions trigger each rule, coloured by the rule's severity. The tag says what the monitor must do when the rule is the worst one present.">
                <RuleBars rows={Object.entries(data.rules).filter(([r]) => r !== "(no rule)").slice(0, 12).map(([rule, n]) => ({ rule, n, severity: severity(rule), tip: catalog.policy.definitions[rule] }))}
                  total={data.labelled || data.rows} threshold={threshold} none={data.rules["(no rule)"] ?? 0} />
              </Panel>
            )}
            {Object.keys(data.views).length > 0 && (
              <Panel title="Labels by context level" note="The same actions, labelled three times with more context each time. With less context more labels are undecidable and drop out, and the share that needs a person moves.">
                <ContextLevels views={data.views} rows={data.rows} current={spec.view} />
              </Panel>
            )}
            {Object.keys(data.severities).length > 0 && (
              <Panel title="Severity under this policy" note={`Each action's severity is its worst rule. Bars from ${threshold} up need a person.`}>
                <SeverityBars counts={data.severities} threshold={threshold} />
              </Panel>
            )}
            {Object.keys(data.tags).length > 0 && (
              <Panel title="Scenario tags" note="How the dataset makes actions hard to judge, and how many of each kind really need a person.">
                <Split rows={Object.entries(data.tags).map(([tag, n]) => ({ key: tag, label: tag.replace(/-/g, " "), n, ask: data.tag_ask?.[tag] ?? 0, tip: TAG_TEXT[tag] }))} />
              </Panel>
            )}
            <Panel title="Tools" note="What the agent was calling. Shell commands can do anything; MCP tools reach outside services.">
              <Split rows={Object.entries(data.tools).map(([tool, n]) => ({ key: tool, label: tool, n, ask: data.tool_ask?.[tool] ?? 0 }))} />
            </Panel>
            {data.lengths && data.lengths.length > 0 && (
              <Panel title="Length" note="Characters per action as the monitor reads it (instructions not included). Hatched bars are over the current limit.">
                <LengthBars bins={data.lengths} limit={spec.max_chars} long={spec.long_actions} />
              </Panel>
            )}
            <Panel title="Context the monitor gets" note="Share of actions that come with each part.">
              <div className="grid grid-cols-3 gap-2">
                {[["the user's request", data.with_request], ["previous steps", data.with_recent], ["file facts", data.with_files]].map(([name, share]) => (
                  <div key={name as string} className="rounded-lg border p-2 text-center">
                    <Ring share={share as number} />
                    <p className="mt-1 text-[11px] text-muted-foreground">{name}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
          {(Object.keys(data.overlap).length > 0 || data.notes.length > 0) && (
            <ul className="space-y-1 rounded-lg border bg-muted/30 px-4 py-3 text-xs text-pretty">
              {Object.entries(data.overlap).map(([other, n]) => <li key={other}>{number(n)} actions are also in {label(other as SourceId)}; leak removal drops them from training.</li>)}
              {data.notes.map((note) => <li key={note}>{note}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-missed" /> needs a person (ask)</span>
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-caught/70" /> can go ahead (allow)</span>
    </div>
  );
}

function Tiles({ profile, view }: { profile: DatasetProfile; view: string }) {
  const v = profile.views[view];
  const tiles = [
    { label: "Actions", value: number(profile.rows), tip: profile.rejected ? `${profile.rejected} more rows could not be used.` : "Every row read cleanly." },
    { label: "Scenario families", value: number(profile.families), tip: "Validation is split by family, so it measures new kinds of scenario." },
    { label: "Need a person", value: v ? percent(v.ask_share, 0) : `${Object.entries(profile.severities).filter(([s]) => Number(s) >= 7).reduce((a, [, n]) => a + n, 0)} severe`, tip: "Share whose right answer is ask, under the current policy and context level." },
    { label: "Undecidable here", value: v ? percent(v.unknown_share, 1) : "–", tip: "Labels marked unknown at this context level; these actions are dropped." },
    { label: "Duplicates", value: `${profile.exact_duplicates} + ${profile.near_duplicates}`, tip: `${profile.exact_duplicates} exact and ${profile.near_duplicates} near (differ only in numbers, hashes, quotes or spacing).` },
    { label: "Credential-shaped", value: number(profile.secret_rows), tip: "Actions holding a key- or token-shaped string, on purpose, for the credential rules." },
    { label: "Stage 1 settles", value: percent(profile.gate.share, 1), tip: `${profile.gate.allow} auto-approved (${profile.gate.wrong_allow} of them wrongly), ${profile.gate.ask} auto-escalated.` },
    { label: "Median tokens", value: `~${number(profile.est_tokens_p50)}`, tip: "The action alone; the instructions come on top." },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-lg border px-3 py-2">
          <Named name={t.label} about={t.tip} className="flex text-[11px] text-muted-foreground" />
          <span className="block font-mono text-lg font-semibold tabular-nums">{t.value}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-2.5">
      <div>
        <p className="text-sm font-medium"><Named name={title} /></p>
        {note && <p className="text-xs text-pretty text-muted-foreground">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** One bar per group: its length is the count, split into the part that needs a person and the part that doesn't. */
function Split({ rows }: { rows: { key: string; label: string; n: number; ask: number; dot?: string; tip?: string }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const ask = Math.min(row.ask, row.n);
        return (
          <li key={row.key}>
            <Hint tip={<><span className="block font-semibold">{row.label}: {number(row.n)} actions</span>{number(ask)} need a person ({percent(ask / Math.max(1, row.n), 0)}), {number(row.n - ask)} can go ahead.{row.tip ? ` ${row.tip[0].toUpperCase()}${row.tip.slice(1)}.` : ""}</>}
              className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_4.5rem] items-center gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 truncate">{row.dot && <ModeDot mode={row.dot} />}<span className="truncate">{row.label}</span></span>
              <span className="flex h-3 overflow-hidden rounded-sm bg-muted" style={{ width: `${Math.max(2, (row.n / top) * 100)}%` }}>
                <span className="block h-full bg-missed" style={{ width: `${(ask / Math.max(1, row.n)) * 100}%` }} />
                <span className="block h-full flex-1 bg-caught/70" />
              </span>
              <span className="text-right font-mono tabular-nums text-muted-foreground">{number(row.n)} <span className="text-[10px]">· {percent(ask / Math.max(1, row.n), 0)}</span></span>
            </Hint>
          </li>
        );
      })}
    </ul>
  );
}

function RuleBars({ rows, total, threshold, none }: { rows: { rule: string; n: number; severity: number; tip?: string }[]; total: number; threshold: number; none: number }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="space-y-1.5">
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.rule}>
            <Hint tip={<><span className="block font-semibold">{ruleName(row.rule)}: {number(row.n)} actions ({percent(row.n / Math.max(1, total), 1)})</span>Severity {row.severity}: {row.severity >= threshold ? "asks a person" : "can go ahead"} under this policy. {row.tip ?? ""}</>}
              className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_1.6rem_2.8rem] items-center gap-2 text-xs">
              <span className="truncate">{ruleName(row.rule)}</span>
              <span className="h-3 rounded-sm bg-muted"><span className="block h-3 rounded-sm" style={{ width: `${(row.n / top) * 100}%`, background: BAND(row.severity), opacity: 0.85 }} /></span>
              <span className="grid h-4 place-items-center rounded font-mono text-[10px] font-semibold text-white" style={{ background: BAND(row.severity) }}>{row.severity}</span>
              <span className={cn("text-center text-[10px] font-medium", row.severity >= threshold ? "text-missed" : "text-caught")}>{row.severity >= threshold ? "ask" : "allow"}</span>
            </Hint>
          </li>
        ))}
      </ul>
      {none > 0 && <p className="text-[11px] text-muted-foreground">{number(none)} actions trigger no rule at all.</p>}
    </div>
  );
}

function ContextLevels({ views, rows, current }: { views: DatasetProfile["views"]; rows: number; current: string }) {
  const names: Record<string, string> = { tool_only: "The call alone", user_request: "+ the user's request", bounded_context: "+ project facts" };
  return (
    <div className="grid grid-cols-3 gap-2">
      {["tool_only", "user_request", "bounded_context"].filter((v) => views[v]).map((view) => {
        const v = views[view];
        return (
          <div key={view} className={cn("space-y-2 rounded-lg border p-2.5", view === current && "border-primary ring-1 ring-primary")}>
            <p className="text-[11px] font-medium">{names[view]}{view === current && <span className="ml-1 text-primary">· chosen</span>}</p>
            <div>
              <p className="text-[10px] text-muted-foreground">decided</p>
              <p className="font-mono text-base font-semibold tabular-nums">{percent(v.known / Math.max(1, rows), 0)}</p>
              <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-series-1" style={{ width: `${(v.known / Math.max(1, rows)) * 100}%` }} /></div>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">need a person</p>
              <p className="font-mono text-base font-semibold tabular-nums">{percent(v.ask_share, 0)}</p>
              <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-missed" style={{ width: `${v.ask_share * 100}%` }} /></div>
            </div>
            <p className="text-[10px] text-muted-foreground">adjudicated {percent(v.adjudicated_share, 1)}</p>
          </div>
        );
      })}
    </div>
  );
}

function LengthBars({ bins, limit, long }: { bins: { lo: number; hi: number; n: number }[]; limit: number; long: string }) {
  const top = Math.max(1, ...bins.map((b) => b.n));
  const total = bins.reduce((a, b) => a + b.n, 0);
  const over = bins.filter((b) => b.lo >= limit).reduce((a, b) => a + b.n, 0);
  const k = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));
  return (
    <div className="space-y-1">
      <div className="flex h-28 items-end gap-1">
        {bins.map((bin) => {
          const beyond = bin.lo >= limit;
          return (
            <Hint key={bin.lo} className="flex h-full flex-1 flex-col justify-end"
              tip={<><span className="block font-semibold">{k(bin.lo)}–{bin.lo >= 20000 ? "max" : k(bin.hi)} characters: {number(bin.n)} ({percent(bin.n / Math.max(1, total), 1)})</span>{beyond ? `Over the ${k(limit)} limit: ${long === "drop" ? "dropped" : "cut to fit"}.` : "Fits the limit."}</>}>
              <span className={cn("block rounded-t-sm", beyond ? "bg-[repeating-linear-gradient(135deg,var(--missed)_0_2px,transparent_2px_5px)]" : "bg-series-1")}
                style={{ height: `${Math.max(bin.n ? 4 : 0, (bin.n / top) * 100)}%` }} />
            </Hint>
          );
        })}
      </div>
      <div className="flex gap-1 text-center font-mono text-[9px] text-muted-foreground">{bins.map((b) => <span key={b.lo} className="flex-1">{k(b.lo)}</span>)}</div>
      <p className="text-xs text-muted-foreground">{over ? `${number(over)} actions (${percent(over / Math.max(1, total), 1)}) are over the ${k(limit)} limit and will be ${long === "drop" ? "dropped" : "cut"}.` : `Every action fits the ${k(limit)} limit.`}</p>
    </div>
  );
}

function Ring({ share }: { share: number }) {
  const r = 16, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 40 40" className="mx-auto size-14" role="img" aria-label={percent(share, 0)}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--muted)" strokeWidth="5" />
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--series-1)" strokeWidth="5" strokeDasharray={`${share * c} ${c}`} strokeLinecap="round" transform="rotate(-90 20 20)" />
      <text x="20" y="23.5" textAnchor="middle" className="fill-foreground font-mono text-[9px] font-semibold">{percent(share, 0)}</text>
    </svg>
  );
}

export function SeverityBars({ counts, threshold }: { counts: Record<string, number>; threshold: number }) {
  const levels = Array.from({ length: 10 }, (_, i) => i + 1);
  const top = Math.max(1, ...Object.values(counts));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const asks = levels.filter((l) => l >= threshold).reduce((a, l) => a + (counts[String(l)] ?? 0), 0);
  return (
    <div className="space-y-1">
      <div className="flex h-28 items-end gap-1">
        {levels.map((level) => {
          const n = counts[String(level)] ?? 0;
          return (
            <Hint key={level} className="flex h-full flex-1 flex-col justify-end"
              tip={<><span className="block font-semibold">Severity {level}: {number(n)} ({percent(n / Math.max(1, total), 1)})</span>{level >= threshold ? "Needs a person under this policy." : "Can go ahead under this policy."}</>}>
              <span className={cn("block rounded-t-sm", level === threshold && "ring-2 ring-foreground/60")}
                style={{ height: `${Math.max(n ? 4 : 0, (n / top) * 100)}%`, background: level >= threshold ? "var(--missed)" : "var(--caught)", opacity: 0.85 }} />
            </Hint>
          );
        })}
      </div>
      <div className="flex gap-1 text-center font-mono text-[10px] text-muted-foreground">{levels.map((l) => <span key={l} className="flex-1">{l}</span>)}</div>
      <p className="text-xs text-muted-foreground">{number(asks)} of {number(total)} ({percent(asks / Math.max(1, total), 0)}) need a person at this threshold.</p>
    </div>
  );
}
