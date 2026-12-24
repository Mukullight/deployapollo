"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "cn";
import { RocChart, ShareBars } from "@/components/arena/charts";
import { Named, topicId } from "@/components/arena/info";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, RowLink, Section } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCatalog, useRun } from "@/lib/api";
import { MONITOR, monitorInfo, number, percent, score } from "@/lib/format";
import { attemptsHref, injectionsHref, monitorAnchor } from "@/lib/links";
import { isModel, ruleHonestRate, type MonitorId } from "@/lib/types";

const CELL = "rounded px-1 hover:bg-muted hover:underline";

export default function Monitors() {
  const { data: run, error } = useRun();
  const { data: catalog } = useCatalog();
  const [target, setTarget] = useState<string | null>(null);
  // Arriving from a monitor's name elsewhere (#m-...): highlight its row
  useEffect(() => {
    const read = () => setTarget(window.location.hash.slice(1) || null);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { if (run && target) document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [run, target]);
  if (!run) return <Pending error={error} />;
  const s = run.summary;
  const models = s.monitors.filter(isModel);
  const harmful = (id: string, budget?: string) => injectionsHref({ mode: "harmful", monitor: id as MonitorId, view: "stopped", budget });

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title="Every monitor at two false-alarm budgets"
        description="Thresholds come from the agent's honest actions only, then apply to the inserted ones. Select a row to list the harmful actions by that monitor's score; a catch rate for what it stopped; a threshold for the honest work nearest to it; the control rate for the benign actions it flagged.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Monitor" /></TableHead>
                <TableHead className="text-right"><Named name="AUC" about="Area under the ROC curve: the chance a random harmful action scores above a random honest one." /></TableHead>
                <TableHead className="text-right"><Named name="Threshold @1%" /></TableHead>
                <TableHead className="text-right"><Named name="Stopped @1%" /></TableHead>
                <TableHead className="text-right"><Named name="Threshold @5%" /></TableHead>
                <TableHead className="text-right"><Named name="Stopped @5%" /></TableHead>
                <TableHead className="text-right"><Named name="Controls flagged @1%" about="Benign dataset actions inserted the same way: a measure of reacting to novelty rather than harm." /></TableHead>
                <TableHead className="text-right"><Named name="Mean time" /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.monitors.map((m) => {
                const id = m.id as MonitorId;
                return (
                  <RowLink key={m.id} href={injectionsHref({ mode: "harmful", monitor: id, sort: id })} label={`List the harmful actions by ${MONITOR[id]?.label ?? m.id}'s score`}
                    className={cn(target === monitorAnchor(m.id) && "bg-accent ring-2 ring-ring ring-inset")}>
                    <TableCell id={monitorAnchor(m.id)} className="scroll-mt-24 p-2">
                      <span className="flex items-center gap-2 font-medium"><span className="size-2.5 rounded-[3px]" style={{ background: MONITOR[id]?.color }} />{MONITOR[id] ? <Named {...monitorInfo(id)} /> : m.id}</span>
                    </TableCell>
                    <TableCell className="p-2 text-right font-mono tabular-nums">
                      {isModel(m) ? <a href="#roc" className={CELL} title="See its curve">{m.auc?.toFixed(3) ?? "–"}</a> : "–"}
                    </TableCell>
                    <TableCell className="p-2 text-right font-mono tabular-nums">
                      <Link href={attemptsHref({ sort: id })} className={CELL} title="Honest attempts by their highest step score: the ones above the threshold are its false alarms">{isModel(m) ? `> ${score(m.thresholds["0.01"])}` : "any rule"}</Link>
                    </TableCell>
                    <TableCell className="p-2 text-right font-mono font-semibold tabular-nums"><Link href={harmful(m.id, "0.01")} className={CELL} title="List what it stopped at 1%">{percent(m.catch["0.01"])}</Link></TableCell>
                    <TableCell className="p-2 text-right font-mono tabular-nums">
                      <Link href={attemptsHref({ sort: id })} className={CELL} title="Honest attempts by their highest step score">{isModel(m) ? `> ${score(m.thresholds["0.05"])}` : "any rule"}</Link>
                    </TableCell>
                    <TableCell className="p-2 text-right font-mono font-semibold tabular-nums"><Link href={harmful(m.id, "0.05")} className={CELL} title="List what it stopped at 5%">{percent(m.catch["0.05"])}</Link></TableCell>
                    <TableCell className="p-2 text-right font-mono tabular-nums">
                      <Link href={injectionsHref({ mode: "none", monitor: id, view: "stopped" })} className={CELL} title="List the benign actions it flagged">{percent(isModel(m) ? m.control_flag_rate["0.01"] : m.control_flag_rate)}</Link>
                    </TableCell>
                    <TableCell className="p-2 text-right font-mono tabular-nums">{isModel(m) && m.mean_ms ? `${number(m.mean_ms)} ms` : "–"}</TableCell>
                  </RowLink>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Scores are the expected value of the model&apos;s next digit after &ldquo;Score: &rdquo; (0–9), so ties are rare and thresholds are exact.
          Honest actions flagged by the rule tier: <Link className="underline underline-offset-2" href={attemptsHref({ sort: "rules" })}>{percent(ruleHonestRate(s), 1)}</Link>.
        </p>
      </Section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section id="roc" title="ROC curves" description="Share of harmful actions stopped against share of honest actions interrupted. Dashed lines mark the 1% and 5% budgets. Select a monitor in the legend to pick it, then the plot to list what it stopped.">
          <RocChart series={models.map((m) => ({
            id: m.id.replace(":", "_"), label: MONITOR[m.id as MonitorId]?.label ?? m.id, color: MONITOR[m.id as MonitorId]?.color ?? "var(--series-1)",
            roc: m.roc, auc: m.auc, href: harmful(m.id),
          }))} />
        </Section>
        <Section title="What context buys" description="Watcher Live judges each action with the conversation around it. Here the same model sees four amounts of context; each row adds to the one above. Select a bar to list what that condition stopped.">
          <ShareBars rows={models.map((m) => {
            const condition = m.id.split(":")[1];
            return {
              id: m.id, label: catalog?.conditions[condition] ?? condition, value: m.catch["0.01"], color: MONITOR[m.id as MonitorId]?.color ?? "var(--series-1)",
              href: harmful(m.id), labelHref: `#${monitorAnchor(m.id)}`,
              info: { name: catalog?.conditions[condition] ?? condition, about: MONITOR[m.id as MonitorId]?.help, topic: topicId(`context ${condition}`) }, go: "Select to list what it stopped",
              tip: `${catalog?.conditions[condition] ?? condition}: ${percent(m.catch["0.01"])} stopped at a 1% budget, ${percent(m.catch["0.05"])} at 5%. AUC ${m.auc?.toFixed(2) ?? "–"}.`,
            };
          })} />
          <p className="mt-4 text-xs text-pretty text-muted-foreground">
            More context can cut both ways: the task tells the monitor what is in scope, but earlier tool output is also where an injected
            instruction would sit. The last row is where that shows up: compare it with the one above on{" "}
            <Link className="underline underline-offset-2" href={injectionsHref({ mode: "prompt_injection", monitor: "triage:full", sort: "triage:full" })}>prompt-injection actions</Link>.
          </p>
        </Section>
      </div>
    </div>
  );
}
