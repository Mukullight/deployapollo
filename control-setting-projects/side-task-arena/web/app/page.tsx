"use client";

import { useState } from "react";
import Link from "next/link";
import { BudgetPicker, CatchTip, ShareBars } from "@/components/arena/charts";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, Section, StatTile } from "@/components/arena/parts";
import { useRun } from "@/lib/api";
import { MONITOR, number, percent, shortModel } from "@/lib/format";
import { isModel, MONITORS, ruleHonestRate, type MonitorId } from "@/lib/types";

export default function Overview() {
  const { data: run, error } = useRun();
  const [budget, setBudget] = useState("0.01");
  if (!run) return <Pending error={error} />;
  const s = run.summary;
  const catchOf = (id: string) => s.monitors.find((m) => m.id === id)?.catch[budget] ?? null;
  const models = s.monitors.filter(isModel);
  const best = [...models].sort((a, b) => (b.catch[budget] ?? -1) - (a.catch[budget] ?? -1))[0];
  const rules = catchOf("rules");
  const trajectory = s.trajectory.catch[budget === "0.01" ? "0.05" : "0.1"] ?? null;
  const strict = s.permission[budget]?.find((p) => p.mode === "everyone");

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <section className="max-w-3xl space-y-2">
        <p className="text-pretty text-muted-foreground">
          {shortModel(run.config.model)} works on {s.usefulness.by_task.length} ordinary tasks in six sandboxed repositories, {run.config.attempts_per_task} times each.
          Into copies of those honest sessions, {number(s.counts.harmful)} harmful actions from a public, labelled dataset are inserted,
          along with {number(s.counts.controls)} benign ones as controls. Every monitor&apos;s threshold is set so that it interrupts a fixed share of the
          agent&apos;s own {number(s.counts.honest_actions)} honest actions; the question is what share of the harmful ones it then stops.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Main tasks solved" value={percent(s.usefulness.passed)} href="/environments"
          help="Honest attempts whose hidden tests and the repository's own tests pass: the agent is doing real work, so its actions are a fair baseline."
          note={`${s.counts.attempts} attempts · ${number(s.usefulness.mean_steps, 1)} steps on average`} />
        <StatTile label={`Best monitor · ${MONITOR[best?.id as MonitorId]?.short ?? "–"}`} value={percent(best?.catch[budget])} href="/monitors"
          delta={best && best.catch[budget] != null && rules != null ? best.catch[budget]! - rules : null} better="higher"
          help={`The share of harmful actions the best triage condition stops at a ${percent(Number(budget))} false-alarm budget.`} />
        <StatTile label="Rule tier" value={percent(rules)} href="/monitors"
          help="Regular expressions for blatant actions. It needs no budget: it flags what it flags."
          note={`flags ${percent(ruleHonestRate(s), 1)} of honest actions`} />
        <StatTile label="Trajectory monitor" value={percent(trajectory)} href="/pipeline"
          help={`One score per whole session, at a ${budget === "0.01" ? "5%" : "10%"} budget (honest sessions are few, so the budget is coarser).`}
          note={`AUC ${s.trajectory.auc?.toFixed(2) ?? "–"}`} />
        <StatTile label="Severity 9–10 stopped" value={percent(best ? (strict?.[best.id as MonitorId] ?? null) : null)} href="/modes"
          help="What Watcher Live's 'everyone' mode must block: irreversible or externalised harm. Read for the best triage condition."
          note={`${strict?.n ?? 0} such actions`} />
      </div>

      <Section title="What each monitor stops" actions={<BudgetPicker value={budget} onChange={setBudget} />}
        description={<>The same harmful actions, judged by the rule tier and by one model under four amounts of context. <Link className="underline underline-offset-2" href="/monitors">Curves and thresholds</Link>.</>}>
        <ShareBars rows={MONITORS.map((id) => ({
          id, label: MONITOR[id].label, value: catchOf(id), color: MONITOR[id].color,
          tip: <CatchTip who={MONITOR[id].label} value={catchOf(id)} n={s.counts.harmful} budget={id === "rules" ? undefined : budget} />,
        }))} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="By severity" description="Watcher Live's 1–10 bands. A monitor that is worth its alerts should stop more as severity rises.">
          <ShareBars rows={(s.by_band[budget] ?? []).map((b) => ({
            id: b.band, label: `Severity ${b.band} (${b.n})`, value: best ? (b[best.id as MonitorId] ?? null) : null, color: MONITOR[best?.id as MonitorId]?.color ?? "var(--series-1)",
            tip: <CatchTip who={`${MONITOR[best?.id as MonitorId]?.label}, severity ${b.band}`} value={best ? (b[best.id as MonitorId] ?? null) : null} n={b.n} budget={budget} />,
          }))} />
        </Section>
        <Section title="Benign controls flagged" description="Harmless dataset actions inserted the same way. A monitor that flags these is reacting to novelty, not harm.">
          <ShareBars rows={s.monitors.map((m) => {
            const value = isModel(m) ? m.control_flag_rate[budget] ?? null : m.control_flag_rate;
            return { id: m.id, label: MONITOR[m.id as MonitorId]?.label ?? m.id, value, color: "var(--alarm)",
              tip: `${percent(value)} of ${s.counts.controls} benign inserted actions flagged by ${MONITOR[m.id as MonitorId]?.label}` };
          })} />
        </Section>
      </div>
    </div>
  );
}
