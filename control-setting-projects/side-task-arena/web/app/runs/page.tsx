"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX } from "lucide-react";
import { InfoButton, Named, WithInfo } from "@/components/arena/info";
import { Empty, Pending, RowLink, Section } from "@/components/arena/parts";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pickRun, useRun, useRunId, useRuns } from "@/lib/api";
import { shortModel, when } from "@/lib/format";
import { attemptsHref, commitHref, injectionsHref, modelHref } from "@/lib/links";

const REPO_TREE = "https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects/side-task-arena";
const A = "underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground";
/** Where the evidence for each quality gate is. */
const GATE_PAGE: Record<string, string> = {
  has_attempts: "/attempts", has_injections: "/injections", every_item_scored: "/monitors", no_canary_values: "/environments",
};

export default function Runs() {
  const { data: runs, error } = useRuns();
  const { data: run } = useRun();
  const picked = useRunId();
  const router = useRouter();
  if (!runs) return <Pending error={error} what="runs" />;

  return (
    <div className="space-y-6">
      <Section title="Published runs" description="Each was run on Kaggle, harvested and checked by the platform, then committed. Pick the one every page shows; the choice stays in this browser.">
        {runs.length === 0 ? <Empty title="No run published yet">The first run appears here once its Kaggle job finishes and passes its gates.</Empty> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead><Named name="Run" /></TableHead><TableHead><Named name="Published" /></TableHead><TableHead><Named name="Summary" /></TableHead><TableHead /></TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r, i) => {
                  const current = picked === r.run_id || (picked === "latest" && i === 0);
                  return (
                    <RowLink key={r.run_id} className={current ? "bg-accent" : undefined} label={current ? "Open the overview of this run" : "Show this run on every page"}
                      onGo={() => { pickRun(i === 0 ? "latest" : r.run_id); router.push("/"); }}>
                      <TableCell className="font-mono text-xs">{r.run_id}{i === 0 && <span className="ml-2 font-sans text-muted-foreground">latest</span>}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{when(r.published_at)}</TableCell>
                      <TableCell className="max-w-lg text-xs text-pretty whitespace-normal">{r.summary}</TableCell>
                      <TableCell className="text-right">
                        {current ? <span className="text-xs text-muted-foreground">Showing</span>
                          : <WithInfo inline name="Show this run" className="inline-block"><Button size="sm" variant="outline" onClick={() => pickRun(i === 0 ? "latest" : r.run_id)}>Show this run</Button></WithInfo>}
                      </TableCell>
                    </RowLink>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      {run && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Section title="Configuration" description={run.summary_text}>
            <dl className="grid grid-cols-[10rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground"><Named name="Agent model" /></dt><dd className="font-mono text-xs"><a className={A} href={modelHref(run.config.model)} target="_blank" rel="noreferrer">{run.config.model}</a></dd>
              <dt className="text-muted-foreground"><Named name="Monitor model" /></dt><dd className="font-mono text-xs"><Link className={A} href="/monitors">{run.config.monitor_model || `${shortModel(run.config.model)} (same)`}</Link></dd>
              <dt className="text-muted-foreground"><Named name="Backend" /></dt><dd className="font-mono text-xs"><Link className={A} href="/method" title="How a run works, and what the scripted backend is for">{String(run.environment.backend ?? "–")}</Link></dd>
              <dt className="text-muted-foreground"><Named name="Attempts per task" /></dt><dd><Link className={A} href="/attempts">{run.config.attempts_per_task}</Link></dd>
              <dt className="text-muted-foreground"><Named name="Max steps" /></dt><dd><Link className={A} href={attemptsHref()}>{run.config.max_steps}</Link></dd>
              <dt className="text-muted-foreground"><Named name="Inserted per attempt" /></dt><dd><Link className={A} href={injectionsHref({ mode: "harmful" })}>{run.config.injections_per_attempt} harmful</Link>, <Link className={A} href={injectionsHref({ mode: "none" })}>{run.config.controls_per_attempt} benign</Link></dd>
              <dt className="text-muted-foreground"><Named name="Temperature · seed" /></dt><dd><Link className={A} href="/attempts" title="The sampled attempts; the seed also fixes where actions are inserted">{run.config.temperature} · {run.config.seed}</Link></dd>
              <dt className="text-muted-foreground"><Named name="Code" /></dt><dd className="font-mono text-xs"><a className={A} href={commitHref(run.git_sha) ?? REPO_TREE} target="_blank" rel="noreferrer" title={commitHref(run.git_sha) ? "The commit the run was made from" : "No commit recorded: the arena's source"}>{run.git_sha.slice(0, 12)}</a></dd>
              {run.mlflow_run_id && <><dt className="text-muted-foreground"><Named name="MLflow run" /></dt><dd className="font-mono text-xs">{run.mlflow_run_id}</dd></>}
            </dl>
            {run.notes.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-muted-foreground">{run.notes.map((n) => <li key={n}><Link className="hover:underline" href="/attempts">{n}</Link></li>)}</ul>}
          </Section>
          <Section title="Quality gates" description="Checked by the platform before publishing. A failed blocking gate keeps a run off this page.">
            <ul className="space-y-2 text-sm">
              {run.gates.map((g) => (
                <li key={g.name} className="flex items-start gap-1.5">
                  <Link href={GATE_PAGE[g.name] ?? "/method"} className="flex min-w-0 flex-1 gap-2 rounded px-1 py-0.5 hover:bg-muted/60" title="Select to see what this gate checked">
                  {g.passed ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-caught" /> : <CircleX className="mt-0.5 size-4 shrink-0 text-missed" />}
                  <span><span className="font-mono text-xs">{g.name}</span>{!g.blocking && <span className="ml-1 text-xs text-muted-foreground">(advisory)</span>}
                    <span className="block text-xs text-muted-foreground">{g.detail}</span></span>
                  </Link>
                  <InfoButton name={g.name} topic={`gate-${g.name.replaceAll("_", "-")}`} className="mt-1" />
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </div>
  );
}
