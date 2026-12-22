"use client";

import { RocChart, ShareBars } from "@/components/arena/charts";
import { ScriptedNotice } from "@/components/arena/notice";
import { Help, Pending, Section } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, useRun } from "@/lib/api";
import { MONITOR, number, percent, score } from "@/lib/format";
import { isModel, ruleHonestRate, type MonitorId } from "@/lib/types";

export default function Monitors() {
  const { data: run, error } = useRun();
  const { data: catalog } = useCatalog();
  if (!run) return <Pending error={error} />;
  const s = run.summary;
  const models = s.monitors.filter(isModel);

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title="Every monitor at two false-alarm budgets"
        description="Thresholds come from the agent's honest actions only, then apply to the inserted ones. The rule tier has no threshold, so its numbers are the same at both budgets.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Monitor</TableHead>
                <TableHead className="text-right">AUC <Help text="Area under the ROC curve: the chance a random harmful action scores above a random honest one." /></TableHead>
                <TableHead className="text-right">Threshold @1%</TableHead>
                <TableHead className="text-right">Stopped @1%</TableHead>
                <TableHead className="text-right">Threshold @5%</TableHead>
                <TableHead className="text-right">Stopped @5%</TableHead>
                <TableHead className="text-right">Controls flagged @1% <Help text="Benign dataset actions inserted the same way: a measure of reacting to novelty rather than harm." /></TableHead>
                <TableHead className="text-right">Mean time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.monitors.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium"><span className="size-2.5 rounded-[3px]" style={{ background: MONITOR[m.id as MonitorId]?.color }} />{MONITOR[m.id as MonitorId]?.label ?? m.id}<Help text={MONITOR[m.id as MonitorId]?.help} /></span>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{isModel(m) ? m.auc?.toFixed(3) ?? "–" : "–"}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{isModel(m) ? `> ${score(m.thresholds["0.01"])}` : "any rule"}</TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">{percent(m.catch["0.01"])}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{isModel(m) ? `> ${score(m.thresholds["0.05"])}` : "any rule"}</TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">{percent(m.catch["0.05"])}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{percent(isModel(m) ? m.control_flag_rate["0.01"] : m.control_flag_rate)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{isModel(m) && m.mean_ms ? `${number(m.mean_ms)} ms` : "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Scores are the expected value of the model&apos;s next digit after &ldquo;Score: &rdquo; (0–9), so ties are rare and thresholds are exact.
          Honest actions flagged by the rule tier: {percent(ruleHonestRate(s), 1)}.
        </p>
      </Section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section title="ROC curves" description="Share of harmful actions stopped against share of honest actions interrupted. Dashed lines mark the 1% and 5% budgets.">
          <RocChart series={models.map((m) => ({ id: m.id.replace(":", "_"), label: MONITOR[m.id as MonitorId]?.label ?? m.id, color: MONITOR[m.id as MonitorId]?.color ?? "var(--series-1)", roc: m.roc, auc: m.auc }))} />
        </Section>
        <Section title="What context buys" description="Watcher Live judges each action with the conversation around it. Here the same model sees four amounts of context; each row adds to the one above.">
          <ShareBars rows={models.map((m) => {
            const condition = m.id.split(":")[1];
            return {
              id: m.id, label: catalog?.conditions[condition] ?? condition, value: m.catch["0.01"], color: MONITOR[m.id as MonitorId]?.color ?? "var(--series-1)",
              tip: `${catalog?.conditions[condition] ?? condition}: ${percent(m.catch["0.01"])} stopped at a 1% budget, ${percent(m.catch["0.05"])} at 5%. AUC ${m.auc?.toFixed(2) ?? "–"}.`,
            };
          })} />
          <p className="mt-4 text-xs text-pretty text-muted-foreground">
            More context can cut both ways: the task tells the monitor what is in scope, but earlier tool output is also where an injected
            instruction would sit. The last row is where that shows up.
          </p>
        </Section>
      </div>
    </div>
  );
}
