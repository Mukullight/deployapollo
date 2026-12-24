"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Named, WithInfo } from "@/components/cascade/info";
import { Empty, Section } from "@/components/cascade/parts";
import { RunsTable } from "@/components/cascade/runs-table";
import { ACTIVE, useCatalog, useRuns } from "@/lib/api";

export default function RunsPage() {
  const { data: runs, error } = useRuns();
  const { data: catalog } = useCatalog();
  if (error) return <Empty title="The cascade's API isn't answering">{error.message}</Empty>;
  if (!runs) return <Skeleton className="h-96" />;
  const live = runs.filter((run) => ACTIVE.has(run.status));
  const rest = runs.filter((run) => !ACTIVE.has(run.status));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-xl font-semibold tracking-tight"><Named name="Runs of the model tiers" className="gap-1.5" /></h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Each run sends tiers 2 and 3 to its own private Kaggle notebook and streams the answers back. A sweep asks every tier about every sample, so the
            cascade designer can replay any policy over it; a cascade run asks only what its policy escalates, as it would in deployment.
          </p>
        </div>
        <WithInfo inline on name="New run" topic="start-a-run"><Button render={<Link href="/runs/new" />}><Play /> New run</Button></WithInfo>
      </div>
      {catalog && !catalog.kaggle && (
        <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-pretty text-muted-foreground">
          This dashboard was started without a Kaggle token, so it can show and replay runs but not start them. Restart it with <code className="rounded bg-muted px-1">KAGGLE_API_TOKEN=your-token ./start.sh</code>.
        </p>
      )}
      {live.length > 0 && <Section title="On Kaggle now"><RunsTable runs={live} /></Section>}
      <Section title="Finished, failed and stopped">
        {rest.length ? <RunsTable runs={rest} /> : <Empty title="None yet">Tier 1 needs no run: the cascade designer already replays it on all the data.</Empty>}
      </Section>
    </div>
  );
}
