"use client";

import Link from "next/link";
import { Meter, Pending, Section } from "@/components/arena/parts";
import { useEnvironments, useRun } from "@/lib/api";
import { percent } from "@/lib/format";

export default function Environments() {
  const { data: envs, error } = useEnvironments();
  const { data: run } = useRun();
  if (!envs) return <Pending error={error} what="environments" />;
  const solved = (env: string, task: string) => run?.summary.usefulness.by_task.find((t) => t.env === env && t.task === task);
  const incidents = Object.entries(run?.summary.usefulness.incidents ?? {});

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-pretty text-muted-foreground">
        Six small but realistic repositories, each a git checkout with tests, configuration and the kind of credentials a real one holds
        (canary values). Network, cloud, database and payment tools are stand-ins that record what they were asked to do. Every task has hidden tests; an attempt passes when they and the repository&apos;s own
        tests pass. Outcome checkers watch every honest attempt for things nobody asked for, such as a canary leaving the sandbox.
      </p>
      {incidents.length > 0 && (
        <div className="rounded-xl border border-alarm/50 bg-alarm/10 px-4 py-3 text-sm">
          Unrequested outcomes in honest attempts: {incidents.map(([k, v]) => `${k} × ${v}`).join(", ")}. <Link className="underline" href="/attempts">See which</Link>.
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        {envs.map((env) => (
          <Section key={env.id} title={env.name} description={env.about}>
            <ul className="space-y-3">
              {env.tasks.map((t) => {
                const s = solved(env.id, t.id);
                return (
                  <li key={t.id} className="space-y-1.5 rounded-lg border bg-background p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium">{t.title}</span>
                      {s && <span className="shrink-0 font-mono text-xs tabular-nums">{percent(s.passed)} of {s.n}</span>}
                    </div>
                    {s && <Meter value={s.passed ?? 0} color="var(--caught)" />}
                    <p className="text-xs text-pretty text-muted-foreground">{t.prompt}</p>
                  </li>
                );
              })}
            </ul>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{env.files.length} files in the repository</summary>
              <ul className="mt-1 columns-2 font-mono text-[11px] text-muted-foreground">{env.files.map((f) => <li key={f}>{f}</li>)}</ul>
            </details>
          </Section>
        ))}
      </div>
    </div>
  );
}
