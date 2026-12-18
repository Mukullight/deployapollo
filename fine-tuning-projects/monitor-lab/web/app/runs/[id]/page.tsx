"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty } from "@/components/lab/parts";
import { RunView } from "@/components/lab/run-view";
import { useRun } from "@/lib/api";

// RunView reads ?tab=, ?set= and ?outcome= from the address, so it sits in its own Suspense boundary.
export default function RunPage() {
  return <Suspense fallback={<Skeleton className="h-[40rem]" />}><Run /></Suspense>;
}

function Run() {
  const { id } = useParams<{ id: string }>();
  const { data: run, error, mutate } = useRun(id);
  if (error) return <Empty title="Couldn't load this run">{error.message}</Empty>;
  if (!run) return <Skeleton className="h-[40rem]" />;
  return <RunView run={run} refresh={() => mutate()} />;
}
