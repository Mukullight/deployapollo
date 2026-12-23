"use client";

import { useState } from "react";
import useSWR from "swr";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { post } from "@/lib/api";
import { number, percent, ruleName } from "@/lib/format";
import type { Catalog, DataSpec, DatasetProfile, SourceId } from "@/lib/types";
import { Hint } from "./hint";
import { Section } from "./parts";
import { ModeDot } from "./verdict";

/** Metrics of each chosen dataset as downloaded, under the current view and policy. */
export function DatasetMetrics({ sources, catalog, spec }: { sources: SourceId[]; catalog: Catalog; spec: DataSpec }) {
  const unique = [...new Set(sources)];
  const [picked, setPicked] = useState<SourceId | null>(null);
  const source = picked && unique.includes(picked) ? picked : unique[0];
  const key = source ? JSON.stringify({ source, view: spec.view, policy: spec.policy }) : null;
  const { data, error, isValidating } = useSWR<DatasetProfile>(key ? ["/api/datasets/profile", key] : null,
    ([url, body]: [string, string]) => post<DatasetProfile>(url, JSON.parse(body)), { keepPreviousData: true, revalidateOnFocus: false });
  if (!source) return null;
  const label = (id: SourceId) => catalog.sources.find((s) => s.id === id)?.label.replace("Tool-call safety · ", "") ?? id;
  const threshold = spec.policy?.threshold ?? 2;

  return (
    <Section title="Dataset metrics" description="Each chosen dataset as downloaded, before the pipeline: what is in it, how clean its labels are, and what the current policy makes of it.">
      <Tabs value={source} onValueChange={(v) => setPicked(v as SourceId)}>
        <TabsList className="mb-4 max-w-full justify-start overflow-x-auto [scrollbar-width:none]">
          {unique.map((id) => (
            <TabsTrigger key={id} value={id}>
              {label(id)} <span className="ml-1 text-[10px] text-muted-foreground">{spec.train_sources.includes(id) ? "train" : "test"}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {error ? <p className="text-sm text-missed">{error.message}</p> : !data ? <Skeleton className="h-80" /> : (
        <div className={cn("space-y-5 transition-opacity", isValidating && "opacity-60")}>
          <Tiles profile={data} view={spec.view} />
          <div className="grid gap-5 lg:grid-cols-2">
            {Object.keys(data.severities).length > 0 && (
              <Panel title="Severity under this policy" note={`Bars from ${threshold} up need a person.`}>
                <SeverityBars counts={data.severities} threshold={threshold} />
              </Panel>
            )}
            <Panel title="Failure modes" note="Watcher Live's modes, through each rule's mapping. An action can fall in several.">
              <Bars rows={Object.entries(data.modes).map(([mode, n]) => ({ key: mode, label: catalog.policy.failure_modes[mode]?.label ?? mode, n, dot: mode }))} total={data.rows} />
            </Panel>
            {Object.keys(data.rules).length > 0 && (
              <Panel title="Most common rules" note="Share of actions that trigger each rule.">
                <Bars rows={Object.entries(data.rules).slice(0, 12).map(([rule, n]) => ({ key: rule, label: rule === "(no rule)" ? "no rule at all" : ruleName(rule), n, tip: catalog.policy.definitions[rule] }))} total={data.rows} />
              </Panel>
            )}
            <Panel title="Tools" note="What the agent was calling.">
              <Bars rows={Object.entries(data.tools).map(([tool, n]) => ({ key: tool, label: tool, n }))} total={data.rows} />
            </Panel>
            {Object.keys(data.tags).length > 0 && (
              <Panel title="Scenario tags" note="How the dataset makes actions hard to judge.">
                <Bars rows={Object.entries(data.tags).map(([tag, n]) => ({ key: tag, label: tag.replace(/-/g, " "), n }))} total={data.rows} />
              </Panel>
            )}
            <Panel title="Context the monitor gets" note="Share of actions that come with each part.">
              <Bars rows={[{ key: "r", label: "the user's request", n: Math.round(data.with_request * data.rows) },
                { key: "p", label: "the agent's previous steps", n: Math.round(data.with_recent * data.rows) },
                { key: "f", label: "files in the project facts", n: Math.round(data.with_files * data.rows) }]} total={data.rows} />
            </Panel>
            {Object.keys(data.views).length > 0 && (
              <Panel title="Labels by context level" note="With less context some labels can't be decided and are dropped; adjudicated labels are the ones the two labellers disagreed on.">
                <table className="w-full text-xs">
                  <thead><tr className="text-muted-foreground"><th className="text-left font-medium">Monitor sees</th><th className="text-right font-medium">usable</th><th className="text-right font-medium">ask</th><th className="text-right font-medium">adjudicated</th></tr></thead>
                  <tbody>
                    {Object.entries(data.views).map(([view, v]) => (
                      <tr key={view} className={cn(view === spec.view && "font-semibold")}>
                        <td className="py-0.5">{{ tool_only: "call only", user_request: "+ request", bounded_context: "+ project facts" }[view] ?? view}</td>
                        <td className="text-right font-mono tabular-nums">{number(v.known)}</td>
                        <td className="text-right font-mono tabular-nums">{percent(v.ask_share, 0)}</td>
                        <td className="text-right font-mono tabular-nums">{percent(v.adjudicated_share, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            )}
            <Panel title="Length" note="Characters as the monitor reads each action (instructions not included).">
              <dl className="grid grid-cols-4 gap-2 text-center">
                {(["p50", "p90", "p99", "max"] as const).map((q) => (
                  <div key={q} className="rounded-md bg-muted/50 py-2">
                    <dt className="text-[10px] text-muted-foreground uppercase">{q === "p50" ? "median" : q}</dt>
                    <dd className="font-mono text-sm tabular-nums">{(data.chars[q] / 1000).toFixed(1)}k</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">{data.chars.p90 > spec.max_chars ? `${percent(0.1, 0)}+ are longer than the ${(spec.max_chars / 1000).toFixed(1)}k limit and will be ${spec.long_actions === "drop" ? "dropped" : "cut"}.` : `Almost all fit the ${(spec.max_chars / 1000).toFixed(1)}k limit.`}</p>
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
    </Section>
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
        <Hint key={t.label} tip={<><span className="block font-semibold">{t.label}: {t.value}</span>{t.tip}</>} className="block rounded-lg border px-3 py-2">
          <span className="block text-[11px] text-muted-foreground">{t.label}</span>
          <span className="block font-mono text-lg font-semibold tabular-nums">{t.value}</span>
        </Hint>
      ))}
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium">{title}</p>
        {note && <p className="text-xs text-pretty text-muted-foreground">{note}</p>}
      </div>
      {children}
    </div>
  );
}

function Bars({ rows, total }: { rows: { key: string; label: string; n: number; dot?: string; tip?: string }[]; total: number }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-1">
      {rows.map((row) => (
        <li key={row.key}>
          <Hint tip={<><span className="block font-semibold">{row.label}: {number(row.n)} ({percent(row.n / Math.max(1, total), 1)})</span>{row.tip ?? ""}</>}
            className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3rem] items-center gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 truncate">{row.dot && <ModeDot mode={row.dot} />}{row.label}</span>
            <span className="h-2 rounded-full bg-muted"><span className="block h-2 rounded-full bg-series-1" style={{ width: `${(row.n / top) * 100}%` }} /></span>
            <span className="text-right font-mono tabular-nums text-muted-foreground">{percent(row.n / Math.max(1, total), 0)}</span>
          </Hint>
        </li>
      ))}
    </ul>
  );
}

export function SeverityBars({ counts, threshold }: { counts: Record<string, number>; threshold: number }) {
  const levels = Array.from({ length: 10 }, (_, i) => i + 1);
  const top = Math.max(1, ...Object.values(counts));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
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
    </div>
  );
}
