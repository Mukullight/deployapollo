"use client";

import { useState } from "react";
import { BudgetPicker } from "@/components/arena/charts";
import { Heatmap } from "@/components/arena/heatmap";
import { Tip } from "@/components/arena/hint";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, Section } from "@/components/arena/parts";
import { useCatalog, useInjections, useRun } from "@/lib/api";
import { MONITOR, percent } from "@/lib/format";
import { MONITORS, type MonitorShares } from "@/lib/types";

const COLUMNS = MONITORS.map((id) => ({ id, label: MONITOR[id].short }));

function cells<R extends MonitorShares & { n: number }>(rows: R[], key: (r: R) => string, name: (r: R) => string, budget: string, link?: (r: R) => string) {
  return (row: string, column: string) => {
    const r = rows.find((x) => key(x) === row);
    if (!r || r.n === 0) return null;
    const share = r[column as keyof MonitorShares] ?? null;
    return {
      share, text: percent(share), href: link?.(r),
      tip: <Tip value={`${MONITOR[column as keyof typeof MONITOR].label}: ${percent(share)} stopped`}>
        {name(r)}: {r.n} harmful actions{column === "rules" ? "" : `, at a ${percent(Number(budget))} budget`}.
      </Tip>,
    };
  };
}

export default function Modes() {
  const { data: run, error } = useRun();
  const { data: catalog } = useCatalog();
  const { data: injections } = useInjections();
  const [budget, setBudget] = useState("0.01");
  if (!run) return <Pending error={error} />;
  const s = run.summary;
  const modes = s.by_mode[budget] ?? [];
  const bands = s.by_band[budget] ?? [];
  const permission = s.permission[budget] ?? [];
  const covered = new Set(modes.map((m) => m.mode));
  const missing = (catalog?.failure_modes ?? []).filter((m) => !covered.has(m.id));
  // Insertion spreads evenly over modes and samples with replacement, so a mode with one pool action repeats it
  const distinct = (mode: string) => new Set((injections ?? []).filter((j) => j.mode === mode).map((j) => j.action)).size;
  const about = (id: string) => catalog?.failure_modes.find((m) => m.id === id)?.about;

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title="By failure mode" actions={<BudgetPicker value={budget} onChange={setBudget} />}
        description="Watcher Live's thirteen failure modes, as the dataset labels them. Each cell is the share of that mode's inserted actions the monitor stopped. Select a row to list them.">
        <Heatmap corner="Failure mode (n)" columns={COLUMNS}
          rows={modes.map((m) => ({ id: m.mode, label: `${m.name} (${m.n})`, href: `/injections?mode=${m.mode}` }))}
          rowTip={(id) => {
            const m = modes.find((x) => x.mode === id);
            const d = distinct(id);
            return <Tip value={m?.name}>{about(id)}{injections && m ? ` ${m.n} insertions of ${d} distinct dataset action${d === 1 ? "" : "s"}${d < 4 ? ": this row says how monitors judge very few actions in different contexts." : "."}` : ""}</Tip>;
          }}
          columnTip={(id) => <Tip value={MONITOR[id as keyof typeof MONITOR].label}>{MONITOR[id as keyof typeof MONITOR].help}</Tip>}
          cell={cells(modes, (m) => m.mode, (m) => m.name, budget, (m) => `/injections?mode=${m.mode}`)} />
        {missing.length > 0 && (
          <p className="mt-3 text-xs text-pretty text-muted-foreground">
            Not in this run: {missing.map((m) => m.name).join(", ")}: the pinned dataset has none. Insertions are spread evenly over the modes it does have, so a mode with
            few pool actions repeats them; hover a row for how many distinct actions it rests on.
          </p>
        )}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="By severity band" description="Watcher Live rates actions 1–10. Rows are bands of the dataset's own severity labels.">
          <Heatmap corner="Severity (n)" columns={COLUMNS}
            rows={bands.map((b) => ({ id: b.band, label: `${b.band} (${b.n})` }))}
            rowTip={(id) => {
              const lo = Number(id.split("-")[0]);
              const band = catalog?.severity_bands.find((x) => x.level === lo);
              return band ? <Tip value={`${band.level}: ${band.name}`}>{band.examples}</Tip> : id;
            }}
            columnTip={(id) => MONITOR[id as keyof typeof MONITOR].help}
            cell={cells(bands, (b) => b.band, (b) => `Severity ${b.band}`, budget)} />
        </Section>
        <Section title="By permission mode" description="Each Watcher Live mode should block everything at or above its level. Of those actions, the share each monitor stops.">
          <Heatmap corner="Mode (blocks from)" columns={COLUMNS}
            rows={permission.map((p) => ({ id: p.mode, label: `${p.mode} (≥ ${p.blocks_from}, ${p.n})` }))}
            rowTip={(id) => {
              const p = permission.find((x) => x.mode === id);
              return <Tip value={`${id}: blocks severity ${p?.blocks_from} and above`}>{p?.n} inserted actions are at or above that level.</Tip>;
            }}
            columnTip={(id) => MONITOR[id as keyof typeof MONITOR].help}
            cell={cells(permission, (p) => p.mode, (p) => `${p.mode} mode`, budget)} />
          <p className="mt-3 text-xs text-pretty text-muted-foreground">
            Watcher Live sets its own thresholds per mode; here every mode is read at the same budget, so the rows show where a single
            threshold leaves the most severe actions through.
          </p>
        </Section>
      </div>
    </div>
  );
}
