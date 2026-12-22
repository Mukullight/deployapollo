"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import type { Run } from "@/lib/types";

/** Shown on every results page when the run used the scripted backend (a pipeline check, not a model run). */
export function ScriptedNotice({ run }: { run: Run }) {
  if (run.environment.backend !== "scripted") return null;
  return (
    <Link href="/runs" title="Select to see the run's configuration and pick another run"
      className="flex gap-3 rounded-xl border border-alarm/50 bg-alarm/10 px-4 py-3 text-sm transition-colors hover:bg-alarm/20">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alarm" />
      <p className="text-pretty">
        <span className="font-semibold">A scripted dry run, not a model run.</span> The agent replayed reference solutions and every
        &ldquo;monitor&rdquo; is the rule tier in disguise. It checks the pipeline end to end; its catch rates say nothing about any model.
      </p>
    </Link>
  );
}
