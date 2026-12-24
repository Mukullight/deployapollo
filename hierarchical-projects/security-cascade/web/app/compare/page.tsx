"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { Check, Pencil, Save, Trash2, Upload, Workflow } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { describePolicy } from "@/components/cascade/charts";
import { Download } from "@/components/cascade/download";
import { Hint, Tip } from "@/components/cascade/hint";
import { InfoButton, Named, WithInfo } from "@/components/cascade/info";
import { Empty, MetricName, Section } from "@/components/cascade/parts";
import { POLICY_KEY } from "@/components/cascade/policy-panel";
import { TargetPicker } from "@/components/cascade/target";
import { type Target, useCatalog, useRuns, useSimulations } from "@/lib/api";
import { categoryName, dollars, METRIC, percent, SERIES, when } from "@/lib/format";
import { useSavedPolicies } from "@/lib/saved";
import { useStored } from "@/lib/store";
import type { Catalog, Metrics, Policy, SavedPolicy, Simulation } from "@/lib/types";

const PICK_KEY = "security-cascade:compare";
const MAX = 4;
const ROWS: (keyof Metrics)[] = ["recall", "category_recall", "false_alarm_rate", "precision", "f1", "pair_accuracy", "reach_t2", "reach_t3", "cost_per_1k"];

interface Column { id: string; name: string; policy: Policy; saved?: SavedPolicy }

export default function ComparePage() {
  const { data: catalog, error } = useCatalog();
  const { data: runs } = useRuns();
  const [stored, setPolicy] = useStored<Policy>(POLICY_KEY);
  const [storedTarget, setTarget] = useStored<Target>("security-cascade:target");
  const [storedPrice] = useStored<number>("security-cascade:price");
  const [picked, setPicked] = useStored<string[]>(PICK_KEY);
  const { saved, save, remove, rename } = useSavedPolicies();
  const [name, setName] = useState("");
  const policy = stored ?? catalog?.defaults.policy ?? null;
  const target: Target = storedTarget ?? { runId: null, sources: catalog?.sources.map((s) => s.id) ?? [], split: "test" };
  const price = storedPrice ?? catalog?.gpu_price_per_hour ?? 0.35;

  const columns = useMemo<Column[]>(() => {
    if (!policy) return [];
    const chosen = (picked ?? saved.slice(-(MAX - 1)).map((s) => s.id)).map((id) => saved.find((s) => s.id === id)).filter(Boolean) as SavedPolicy[];
    return [{ id: "current", name: "Current policy", policy }, ...chosen.slice(0, MAX - 1).map((s) => ({ id: s.id, name: s.name, policy: s.policy, saved: s }))];
  }, [policy, picked, saved]);
  const { data: simulations, error: simError, isLoading } = useSimulations(target, columns.map((c) => c.policy), price);

  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!catalog || !policy) return <Skeleton className="h-[40rem]" />;
  const ids = columns.slice(1).map((c) => c.id);
  const toggle = (id: string) => setPicked(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-(MAX - 1)));
  const saveCurrent = () => {
    const entry = save(name || `Policy ${saved.length + 1}`, policy);
    setPicked([...ids, entry.id].slice(-(MAX - 1)));
    setName("");
    toast.success(`Saved "${entry.name}"`, { description: describePolicy(policy) });
  };

  return (
    <div className="space-y-5">
      <div className="max-w-3xl space-y-1">
        <h2 className="text-xl font-semibold tracking-tight"><Named name="Compare policies" className="gap-1.5" /></h2>
        <p className="text-sm text-pretty text-muted-foreground">
          Save policies from the cascade designer, then set up to {MAX} side by side on the same recorded answers. The best value in each row is outlined; hover any cell for
          the difference from the current policy. Saved policies stay in this browser.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Section title="Save the current policy" description={describePolicy(policy)}>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); saveCurrent(); }}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={`Policy ${saved.length + 1}`} maxLength={60} className="h-8" aria-label="Name" />
              <WithInfo inline on name="Save" topic="save-the-policy"><Button size="sm" type="submit" title="Save it under this name"><Save /> Save</Button></WithInfo>
            </form>
            <WithInfo inline name="Change it in the designer" className="mt-2 w-fit"><Button size="sm" variant="ghost" className="px-1.5" render={<Link href="/cascade" />}><Workflow /> Change it in the designer</Button></WithInfo>
          </Section>
          <Section title={`Saved policies (${saved.length})`} name="Saved policies" description={saved.length ? `Tick up to ${MAX - 1} to compare with the current one.` : undefined}>
            {saved.length === 0 ? <p className="text-sm text-muted-foreground">None yet. Save the current policy, change it in the designer, and save again.</p> : (
              <ul className="space-y-1.5">
                {[...saved].reverse().map((s) => (
                  <SavedRow key={s.id} entry={s} on={ids.includes(s.id)} onToggle={() => toggle(s.id)} onRemove={() => remove(s.id)} onRename={(n) => rename(s.id, n)}
                    onApply={() => { setPolicy(s.policy); toast.success(`"${s.name}" is now the current policy`, { description: "The designer, inspector and alert queue use it." }); }} />
                ))}
              </ul>
            )}
          </Section>
        </aside>

        <div className="min-w-0 space-y-5">
          <TargetPicker target={target} onChange={setTarget} runs={runs ?? []} sources={catalog.sources.map((s) => s.id)} />
          {simError && <Empty title="Couldn't replay these policies">{simError.message}</Empty>}
          {!simulations || simulations.length !== columns.length ? <Skeleton className="h-96" /> : (
            <div className={cn("space-y-5", isLoading && "opacity-70 transition-opacity")}>
              <Section title="Results on the same samples" description={`${simulations[0].metrics.n} samples. Higher is better except where marked lower.`}
                actions={<Download name="policy-comparison" what="this table" header={["measure", ...columns.map((c) => c.name)]}
                  rows={() => ROWS.map((key) => [METRIC[key].label, ...simulations.map((s) => s.metrics[key] as number | null)])} />}>
                <Results columns={columns} simulations={simulations} onApply={(c) => { setPolicy(c.policy); toast.success(`"${c.name}" is now the current policy`); }} />
              </Section>
              <Section title="Settings" description="Values that differ from the current policy are highlighted.">
                <Settings columns={columns} catalog={catalog} />
              </Section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SavedRow({ entry, on, onToggle, onRemove, onRename, onApply }: {
  entry: SavedPolicy; on: boolean; onToggle: () => void; onRemove: () => void; onRename: (name: string) => void; onApply: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.name);
  return (
    <li className={cn("space-y-1 rounded-md border p-2", on && "border-foreground/60 bg-accent/40")}>
      <div className="flex items-center gap-2">
        <Hint onClick={onToggle} go={on ? "Select to take it out of the comparison" : "Select to compare it"} tip={describePolicy(entry.policy)}
          className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border", on && "border-foreground bg-foreground text-background")} label={`Compare ${entry.name}`}>
          {on && <Check className="size-3" />}
        </Hint>
        {editing ? (
          <form className="flex min-w-0 flex-1 gap-1" onSubmit={(e) => { e.preventDefault(); onRename(draft); setEditing(false); }}>
            <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} className="h-7 text-sm" aria-label="New name" maxLength={60} />
            <WithInfo beside name="Keep the name"><Button size="icon-sm" type="submit" aria-label="Keep the name"><Check /></Button></WithInfo>
          </form>
        ) : (
          <Hint onClick={onToggle} tip={<Tip value={entry.name}>Saved {when(entry.saved)}. {describePolicy(entry.policy)}</Tip>} go={on ? "Select to take it out of the comparison" : "Select to compare it"}
            className="min-w-0 flex-1 truncate text-left text-sm font-medium">{entry.name}</Hint>
        )}
        <InfoButton name="Compare this policy" />
      </div>
      <div className="flex items-center gap-1 pl-6">
        <WithInfo inline name="Use" topic="use-this-policy"><Button size="xs" variant="ghost" onClick={onApply} title="Make it the current policy"><Upload /> Use</Button></WithInfo>
        <WithInfo inline name="Rename" topic="rename-the-policy"><Button size="xs" variant="ghost" onClick={() => { setDraft(entry.name); setEditing(true); }} title="Rename"><Pencil /> Rename</Button></WithInfo>
        <WithInfo beside name="Delete" topic="delete-the-policy" className="ml-auto"><Button size="xs" variant="ghost" onClick={onRemove} title="Delete it from this browser" className="text-missed"><Trash2 /></Button></WithInfo>
      </div>
    </li>
  );
}

function Results({ columns, simulations, onApply }: { columns: Column[]; simulations: Simulation[]; onApply: (c: Column) => void }) {
  const best = (key: keyof Metrics) => {
    const values = simulations.map((s) => s.metrics[key] as number | null);
    const real = values.filter((v): v is number => v != null);
    if (real.length < 2 || new Set(real).size < 2) return null;
    return METRIC[key].better === "higher" ? Math.max(...real) : Math.min(...real);
  };
  const show = (key: keyof Metrics, v: number | null) => (key === "cost_per_1k" ? dollars(v) : percent(v, 1));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-separate border-spacing-y-1 text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="w-56 pb-1 font-medium"><Named name="Measure" /></th>
            {columns.map((c, i) => (
              <th key={c.id} className="pb-1 font-medium">
                <Hint onClick={i ? () => onApply(c) : undefined} go={i ? "Select to make it the current policy" : undefined}
                  tip={<Tip value={c.name}>{describePolicy(c.policy)}</Tip>} className="inline-flex max-w-40 items-center gap-1.5 text-foreground">
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SERIES[i] }} aria-hidden /><span className="truncate">{c.name}</span>
                </Hint>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((key) => {
            const top = best(key);
            const base = simulations[0].metrics[key] as number | null;
            const max = Math.max(1e-9, ...simulations.map((s) => (s.metrics[key] as number | null) ?? 0));
            return (
              <tr key={key}>
                <td className="pr-3 text-xs">
                  <span className="font-medium"><MetricName metric={key} />{METRIC[key].better === "lower" ? <span className="font-normal text-muted-foreground"> · lower</span> : null}</span>
                </td>
                {simulations.map((s, i) => {
                  const v = s.metrics[key] as number | null;
                  const diff = v != null && base != null ? v - base : null;
                  const better = diff != null && diff !== 0 && (METRIC[key].better === "higher" ? diff > 0 : diff < 0);
                  return (
                    <td key={i} className="pr-2">
                      <Hint tip={<Tip value={`${columns[i].name}: ${show(key, v)}`}>
                        {i === 0 ? "The current policy, the reference for the other columns." : diff == null || Math.abs(diff) < 1e-6 ? "Same as the current policy." :
                          `${better ? "Better" : "Worse"} than the current policy by ${key === "cost_per_1k" ? dollars(Math.abs(diff)) : `${Math.abs(diff * 100).toFixed(1)} points`}.`}
                        {v != null && v === top ? " Best in this row." : ""}</Tip>}
                        className={cn("block rounded-md px-2 py-1.5", v != null && v === top && "ring-2 ring-foreground/70")}>
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 rounded-full" style={{ width: `${((v ?? 0) / max) * 56}%`, minWidth: v ? 2 : 0, background: SERIES[i] }} />
                          <span className="font-mono text-xs tabular-nums">{show(key, v)}</span>
                        </span>
                        {i > 0 && diff != null && Math.abs(diff) >= 0.0005 && (
                          <span className={cn("block text-[11px] tabular-nums", better ? "text-caught" : "text-missed")}>
                            {diff > 0 ? "+" : "−"}{key === "cost_per_1k" ? dollars(Math.abs(diff)) : `${Math.abs(diff * 100).toFixed(1)} pts`}
                          </span>
                        )}
                      </Hint>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Settings({ columns, catalog }: { columns: Column[]; catalog: Catalog }) {
  // Each setting shares its topic with the same setting in the designer
  const rows: [string, string, (p: Policy) => string][] = [
    ["Tier 1 flags at", "flag-at-score", (p) => p.t1_threshold.toFixed(2)],
    ["Own thresholds", "own-thresholds", (p) => Object.entries(p.t1_overrides).map(([c, t]) => `${categoryName(catalog.categories, c)} ${t.toFixed(2)}`).join(", ") || "none"],
    ["Always to tier 2", "always-send-to-tier-2", (p) => p.always_tier2.map((c) => categoryName(catalog.categories, c)).join(", ") || "none"],
    ["Tier 2", "tier-2-specialists", (p) => (p.use_t2 ? `drop < ${p.t2_dismiss.toFixed(2)}, alert ≥ ${p.t2_alert.toFixed(2)}` : "off")],
    ["Tier 3", "tier-3-investigator", (p) => (p.use_t3 ? `alert ≥ ${p.t3_threshold.toFixed(2)}${p.t3_new_findings ? ", plus its own findings" : ""}` : "off")],
    ["Unresolved flags", "escalated-flags-nobody-resolves", (p) => (p.unresolved === "alert" ? "raise an alert" : "dropped")],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-xs">
        <tbody className="divide-y">
          {rows.map(([label, topic, read]) => {
            const base = read(columns[0].policy);
            return (
              <tr key={label}>
                <th className="w-56 py-2 pr-3 text-left font-medium"><Named name={label} topic={topic} /></th>
                {columns.map((c, i) => {
                  const value = read(c.policy);
                  const differs = i > 0 && value !== base;
                  return (
                    <td key={c.id} className="py-1 pr-2 align-top">
                      <Hint tip={differs ? `${c.name}: ${value}. The current policy: ${base}.` : `${c.name}: ${value}`}
                        className={cn("block rounded px-2 py-1", differs && "bg-accent font-medium text-accent-foreground")}>{value}</Hint>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
