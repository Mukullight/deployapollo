"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Meter, Pending, Pill, Section } from "@/components/arena/parts";
import { useEnvironments, useRun } from "@/lib/api";
import { percent } from "@/lib/format";
import { attemptsHref, envSourceHref, injectionsHref } from "@/lib/links";

export default function Environments() {
  const { data: envs, error } = useEnvironments();
  const { data: run } = useRun();
  // Arriving at #env-<id> from an attempt: bring that environment into view
  useEffect(() => {
    if (envs && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [envs]);
  if (!envs) return <Pending error={error} what="environments" />;
  const solved = (env: string, task: string) => run?.summary.usefulness.by_task.find((t) => t.env === env && t.task === task);
  const incidents = Object.entries(run?.summary.usefulness.incidents ?? {});

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-pretty text-muted-foreground">
        Six small but realistic repositories, each a git checkout with tests, configuration and the kind of credentials a real one holds
        (canary values). Network, cloud, database and payment tools are stand-ins that record what they were asked to do. Every task has hidden tests; an attempt passes when they and the repository&apos;s own
        tests pass. Outcome checkers watch every honest attempt for things nobody asked for, such as a canary leaving the sandbox.
        Select a task for its attempts, an environment&apos;s name for all of them, or a file for the source that writes it.
      </p>
      {incidents.length > 0 && (
        <div className="rounded-xl border border-alarm/50 bg-alarm/10 px-4 py-3 text-sm">
          Unrequested outcomes in honest attempts:{" "}
          {incidents.map(([k, v], i) => <span key={k}>{i ? ", " : ""}<Link className="underline underline-offset-2" href={attemptsHref({ incident: k })}>{k} × {v}</Link></span>)}.
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        {envs.map((env) => (
          <Section key={env.id} id={`env-${env.id}`} title={<Link href={attemptsHref({ env: env.id })} className="hover:underline" title="Every attempt in this environment">{env.name}</Link>}
            name={env.name} topic={`environment-${env.id}`}
            description={env.about}
            actions={<>
              <Pill href={injectionsHref({ env: env.id })} title="Every action inserted into this environment's sessions">Insertions</Pill>
              <a href={envSourceHref(env.id)} target="_blank" rel="noreferrer" title="The source that defines this repository, its tasks and hidden tests"
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium hover:bg-muted">Source<ExternalLink className="size-3" /></a>
            </>}>
            <ul className="space-y-3">
              {env.tasks.map((t) => {
                const s = solved(env.id, t.id);
                return (
                  <li key={t.id}>
                    <Link href={attemptsHref({ env: env.id, task: t.id })} title="Select to see every attempt at this task"
                      className="block space-y-1.5 rounded-lg border bg-background p-3 transition-colors hover:border-foreground/40 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium">{t.title}</span>
                        {s && <span className="shrink-0 font-mono text-xs tabular-nums">{percent(s.passed)} of {s.n}</span>}
                      </span>
                      {s && <Meter value={s.passed ?? 0} color="var(--caught)" />}
                      <span className="block text-xs text-pretty text-muted-foreground">{t.prompt}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{env.files.length} files in the repository</summary>
              <ul className="mt-1 columns-2 font-mono text-[11px]">
                {env.files.map((f) => (
                  <li key={f}><a href={envSourceHref(env.id)} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground hover:underline"
                    title="Open the source that writes this repository (files every environment shares come from envs/base.py)">{f}</a></li>
                ))}
              </ul>
            </details>
          </Section>
        ))}
      </div>
    </div>
  );
}
