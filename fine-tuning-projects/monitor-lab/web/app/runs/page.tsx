"use client";

import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Named, WithInfo } from "@/components/lab/info";
import { Empty, Section } from "@/components/lab/parts";
import { RunsTable } from "@/components/lab/runs-table";
import { ACTIVE, useRuns } from "@/lib/api";

export default function RunsPage() {
  const { data: runs, error } = useRuns();
  if (error) return <Empty title="The lab's API isn't answering">{error.message}</Empty>;
  if (!runs) return <Skeleton className="h-96" />;
  const live = runs.filter((run) => ACTIVE.has(run.status));
  const rest = runs.filter((run) => !ACTIVE.has(run.status));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="Runs" /></h2>
          <p className="text-sm text-muted-foreground">Each run is its own private Kaggle script, so its fine-tuned model stays there for the playground.</p>
        </div>
        <WithInfo inline on name="New run"><Button render={<Link href="/train" />}><FlaskConical /> New run</Button></WithInfo>
      </div>
      {live.length > 0 && <Section title="On Kaggle now"><RunsTable runs={live} /></Section>}
      <Section title="Finished, failed and stopped">
        {rest.length ? <RunsTable runs={rest} /> : <Empty title="None yet" />}
      </Section>
    </div>
  );
}
