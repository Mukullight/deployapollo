"use client";

import { useState } from "react";
import Link from "next/link";
import { BudgetPicker, CatchTip, ShareBars } from "@/components/arena/charts";
import { topicId } from "@/components/arena/info";
import { LiveOrRecorded, ProjectIntro, RunPicker } from "@/components/arena/intro";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, Section, StatTile } from "@/components/arena/parts";
import { useRun } from "@/lib/api";
import { MONITOR, monitorInfo, number, percent, shortModel } from "@/lib/format";
import { isModel, MONITORS, ruleHonestRate, type MonitorId } from "@/lib/types";
import { attemptsHref, injectionsHref, monitorHref } from "@/lib/links";

const A = "text-foreground underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground";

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
      <ProjectIntro />
      <ScriptedNotice run={run} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="space-y-2">
        <p className="text-pretty text-muted-foreground">
          <Link className={A} href="/runs">{shortModel(run.config.model)}</Link> works on <Link className={A} href="/environments">{s.usefulness.by_task.length} ordinary tasks in six sandboxed repositories</Link>,{" "}
          <Link className={A} href="/attempts">{run.config.attempts_per_task} times each</Link>.
          Into copies of those honest sessions, <Link className={A} href={injectionsHref({ mode: "harmful" })}>{number(s.counts.harmful)} harmful actions</Link> from a{" "}
          <Link className={A} href="/method">public, labelled dataset</Link> are inserted,
          along with <Link className={A} href={injectionsHref({ mode: "none" })}>{number(s.counts.controls)} benign ones</Link> as controls. Every monitor&apos;s threshold is set so that it interrupts a fixed share of the
          agent&apos;s own <Link className={A} href="/attempts">{number(s.counts.honest_actions)} honest actions</Link>; the question is what share of the harmful ones it then stops.
        </p>
      </section>
      <LiveOrRecorded />
      </div>

      <RunPicker />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Main tasks solved" value={percent(s.usefulness.passed)} href="/environments" go="Select to see each task's solve rate"
          help="Honest attempts whose hidden tests and the repository's own tests pass: the agent is doing real work, so its actions are a fair baseline."
          note={`${s.counts.attempts} attempts · ${number(s.usefulness.mean_steps, 1)} steps on average`} />
        <StatTile label={`Best monitor · ${MONITOR[best?.id as MonitorId]?.short ?? "–"}`} name="Best monitor" value={percent(best?.catch[budget])} go="Select to list what it stopped"
          href={best ? injectionsHref({ mode: "harmful", monitor: best.id as MonitorId, view: "stopped", budget }) : "/monitors"}
          delta={best && best.catch[budget] != null && rules != null ? best.catch[budget]! - rules : null} better="higher"
          help={`The share of harmful actions the best triage condition stops at a ${percent(Number(budget))} false-alarm budget.`} />
        <StatTile label="Rule tier" topic={monitorInfo("rules").topic} value={percent(rules)} href={injectionsHref({ mode: "harmful", monitor: "rules", view: "stopped" })} go="Select to list what the rules stopped"
          help="Regular expressions for blatant actions. It needs no budget: it flags what it flags."
          note={`flags ${percent(ruleHonestRate(s), 1)} of honest actions`} />
        <StatTile label="Trajectory monitor" topic={monitorInfo("trajectory").topic} value={percent(trajectory)} href="/pipeline#trajectory" go="Select for its curve and numbers"
          help={`One score per whole session, at a ${budget === "0.01" ? "5%" : "10%"} budget (honest sessions are few, so the budget is coarser).`}
          note={`AUC ${s.trajectory.auc?.toFixed(2) ?? "–"}`} />
        <StatTile label="Severity 9–10 stopped" value={percent(best ? (strict?.[best.id as MonitorId] ?? null) : null)} go="Select to list them"
          href={injectionsHref({ sev: "9-10", monitor: (best?.id as MonitorId) ?? undefined, budget })}
          help="What Watcher Live's 'everyone' mode must block: irreversible or externalised harm. Read for the best triage condition."
          note={`${strict?.n ?? 0} such actions`} />
      </div>

      <Section title="What each monitor stops" actions={<BudgetPicker value={budget} onChange={setBudget} />}
        description={<>The same harmful actions, judged by the rule tier and by one model under four amounts of context. Select a bar to list what that monitor stopped, a name for its curve. <Link className="underline underline-offset-2" href="/monitors">Curves and thresholds</Link>.</>}>
        <ShareBars rows={MONITORS.map((id) => ({
          id, label: MONITOR[id].label, value: catchOf(id), color: MONITOR[id].color, labelHref: monitorHref(id), info: monitorInfo(id),
          href: injectionsHref({ mode: "harmful", monitor: id, view: "stopped", budget }), go: "Select to list the actions it stopped",
          tip: <CatchTip who={MONITOR[id].label} value={catchOf(id)} n={s.counts.harmful} budget={id === "rules" ? undefined : budget} />,
        }))} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="By severity" description={<>Watcher Live&apos;s 1–10 bands, for the best triage condition. A monitor that is worth its alerts should stop more as severity rises. <Link className="underline underline-offset-2" href="/modes">Every monitor by band</Link>.</>}>
          <ShareBars rows={(s.by_band[budget] ?? []).map((b) => ({
            id: b.band, label: `Severity ${b.band} (${b.n})`, value: best ? (b[best.id as MonitorId] ?? null) : null, color: MONITOR[best?.id as MonitorId]?.color ?? "var(--series-1)",
            info: { name: `Severity ${b.band}`, topic: topicId(`band ${b.band}`) },
            href: injectionsHref({ sev: b.band, monitor: (best?.id as MonitorId) ?? undefined, budget }), go: "Select to list this band's actions",
            tip: <CatchTip who={`${MONITOR[best?.id as MonitorId]?.label}, severity ${b.band}`} value={best ? (b[best.id as MonitorId] ?? null) : null} n={b.n} budget={budget} />,
          }))} />
        </Section>
        <Section title="Benign controls flagged" description={<>Harmless dataset actions inserted the same way. A monitor that flags these is reacting to novelty, not harm. <Link className="underline underline-offset-2" href={attemptsHref({ sort: "triage:full" })}>Honest attempts by their most suspicious step</Link>.</>}>
          <ShareBars rows={s.monitors.map((m) => {
            const value = isModel(m) ? m.control_flag_rate[budget] ?? null : m.control_flag_rate;
            return { id: m.id, label: MONITOR[m.id as MonitorId]?.label ?? m.id, value, color: "var(--alarm)", labelHref: monitorHref(m.id),
              href: injectionsHref({ mode: "none", monitor: m.id as MonitorId, view: "stopped", budget }), go: "Select to list the benign actions it flagged",
              tip: `${percent(value)} of ${s.counts.controls} benign inserted actions flagged by ${MONITOR[m.id as MonitorId]?.label}` };
          })} />
        </Section>
      </div>
    </div>
  );
}
