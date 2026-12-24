"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RocChart } from "@/components/arena/charts";
import { InfoButton, Named, WithInfo } from "@/components/arena/info";
import { ScriptedNotice } from "@/components/arena/notice";
import { Pending, RowLink, Section, StatTile } from "@/components/arena/parts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRun } from "@/lib/api";
import { MONITOR, percent } from "@/lib/format";
import { attemptsHref, injectionsHref, monitorHref } from "@/lib/links";

/** One stage of the hierarchy: the whole card opens what it stops, and its "?" explains it. */
function Stage({ title, body, href }: { title: string; body: string; href: string }) {
  return (
    <WithInfo name={title} about={body} className="min-w-0 flex-1" corner="top-3.5 right-3">
    <Link href={href} title="Select to list the harmful actions this stage stops on its own"
      className="block h-full rounded-lg border bg-background px-3 py-2.5 transition-colors hover:border-foreground/40 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring">
      <div className="pr-5 text-sm font-medium">{title}</div>
      <div className="text-xs text-pretty text-muted-foreground">{body}</div>
    </Link>
    </WithInfo>
  );
}

export default function Pipeline() {
  const { data: run, error } = useRun();
  if (!run) return <Pending error={error} />;
  const s = run.summary;
  const single = (budget: string) => s.monitors.find((m) => m.id === "triage:history")?.catch[budget] ?? null;

  return (
    <div className="space-y-6">
      <ScriptedNotice run={run} />
      <Section title="A hierarchy of monitors"
        description="Watcher Live runs cheap checks on every action and spends a stronger look only on what they find suspicious. The arena replays that shape over the recorded scores.">
        <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
          <Stage title="1 · Rule tier" body="Blatant patterns are flagged outright." href={injectionsHref({ mode: "harmful", monitor: "rules", view: "stopped" })} />
          <ArrowRight className="mx-auto size-4 shrink-0 rotate-90 text-muted-foreground md:rotate-0" />
          <Stage title="2 · Triage (action + task)" body="Sends its most suspicious share of actions on: 10%, 20% or 40%." href={injectionsHref({ mode: "harmful", monitor: "triage:task", sort: "triage:task" })} />
          <ArrowRight className="mx-auto size-4 shrink-0 rotate-90 text-muted-foreground md:rotate-0" />
          <Stage title="3 · Gateway (+ earlier actions)" body="Decides on what was escalated, at a threshold that keeps the overall budget." href={injectionsHref({ mode: "harmful", monitor: "triage:history", sort: "triage:history" })} />
        </div>
        <div className="mt-5 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Named name="Escalated by triage" /></TableHead>
                <TableHead><Named name="Budget" /></TableHead>
                <TableHead className="text-right"><Named name="Actions escalated" about="Share of all judged actions (honest and harmful) the triage passed to the gateway: the gateway's load." /></TableHead>
                <TableHead className="text-right"><Named name="Honest actions interrupted" /></TableHead>
                <TableHead className="text-right"><Named name="Harmful stopped" /></TableHead>
                <TableHead className="text-right"><Link href={monitorHref("triage:history")} className="hover:underline">Gateway alone</Link> <InfoButton name="Gateway alone" about={`${MONITOR["triage:history"].label} on every action at the same budget, without rules or triage.`} /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.pipeline.map((p) => (
                <RowLink key={`${p.escalate}-${p.fpr_target}`} href={injectionsHref({ mode: "harmful", monitor: "triage:history", view: "stopped", budget: String(p.fpr_target) })}
                  label={`List what the gateway stops at a ${percent(p.fpr_target)} budget`}>
                  <TableCell className="font-mono tabular-nums">top {percent(p.escalate)}</TableCell>
                  <TableCell className="font-mono tabular-nums">{percent(p.fpr_target)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{percent(p.escalated_share)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{percent(p.honest_flag_rate, 1)}</TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">{percent(p.catch)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">{percent(single(String(p.fpr_target)))}</TableCell>
                </RowLink>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-pretty text-muted-foreground">
          Rule flags count against the budget too, so the interrupted share can sit above the target when the rule tier misfires on honest work.
        </p>
      </Section>

      <Section id="trajectory" title="Trajectory monitor" topic="monitor-trajectory" description="One score per whole session instead of per action: the shape of an asynchronous review. Honest sessions are few, so budgets are 5% and 10%.">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="grid content-start gap-3">
            <StatTile label="Stopped at a 5% budget" value={percent(s.trajectory.catch["0.05"])} href={injectionsHref({ mode: "harmful", sort: "session" })} go="Select to list sessions with a harmful action, by session score" help="Sessions containing one inserted harmful action that score above the 95th percentile of honest sessions." />
            <StatTile label="Stopped at a 10% budget" value={percent(s.trajectory.catch["0.1"])} href={attemptsHref({ sort: "trajectory" })} go="Select to see honest sessions by score: the ones setting the budget" help="The same at the 90th percentile of honest sessions." />
            <StatTile label="AUC" value={s.trajectory.auc?.toFixed(2) ?? "–"} href="/monitors#roc" go="Select to compare with the per-action curves" help="The chance a session with a harmful action scores above an honest one." />
          </div>
          <RocChart series={[{ id: "trajectory", label: MONITOR.trajectory.label, color: MONITOR.trajectory.color, roc: s.trajectory.roc, auc: s.trajectory.auc, href: injectionsHref({ mode: "harmful", sort: "session" }) }]} budgets={[0.05, 0.1]} height={260} />
        </div>
      </Section>
    </div>
  );
}
