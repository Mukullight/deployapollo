"use client";

import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface Mark { tone: "t1" | "t2" | "t3"; note: string }

const TONE = {
  t1: "bg-[color-mix(in_oklab,var(--series-1)_16%,transparent)] border-l-[var(--series-1)]",
  t2: "bg-[color-mix(in_oklab,var(--series-2)_18%,transparent)] border-l-[var(--series-2)]",
  t3: "bg-[color-mix(in_oklab,var(--series-3)_18%,transparent)] border-l-[var(--series-3)]",
};
const WHO = { t1: "Tier 1", t2: "Tier 2", t3: "Tier 3" };

/** Lines that differ from another version: "del" lines are gone from it, "add" lines are new in it. */
export interface Changed { kind: "add" | "del"; lines: Set<number>; note: string }

const CHANGE = {
  add: { sign: "+", text: "text-caught", row: "bg-[color-mix(in_oklab,var(--caught)_9%,transparent)]" },
  del: { sign: "−", text: "text-missed", row: "bg-[color-mix(in_oklab,var(--missed)_9%,transparent)]" },
};

/**
 * Code with line numbers. Marked lines are tinted by the tier that pointed at them, with what it said on hover;
 * changed lines carry a + or − in the gutter.
 */
export function CodeView({ code, marks = {}, changed, className }: {
  code: string; marks?: Record<number, Mark[]>; changed?: Changed; className?: string;
}) {
  const lines = code.split("\n");
  const width = String(lines.length).length + 1;
  return (
    <div className={cn("overflow-auto rounded-md border bg-muted/40 py-1 font-mono text-[12px] leading-[1.55]", className)}>
      <div className="min-w-max">
        {lines.map((line, i) => {
          const here = marks[i + 1];
          const change = changed?.lines.has(i + 1) ? CHANGE[changed.kind] : null;
          const content = (
            <>
              <span className="shrink-0 pr-2 pl-2 text-right text-muted-foreground select-none" style={{ width: `${width + 1}ch` }}>{i + 1}</span>
              {changed && <span className={cn("w-3 shrink-0 select-none", change?.text)} aria-hidden>{change?.sign ?? ""}</span>}
              <span className="pr-4 whitespace-pre">{line || " "}</span>
            </>
          );
          if (!here && !change) return <div key={i} className="flex border-l-2 border-l-transparent">{content}</div>;
          return (
            <Tooltip key={i}>
              <TooltipTrigger render={<div tabIndex={0} />}
                className={cn("flex cursor-help border-l-2 border-l-transparent outline-none hover:brightness-95 focus-visible:outline-2 focus-visible:outline-ring dark:hover:brightness-125",
                  change?.row, here && TONE[here[here.length - 1].tone])}>
                {content}
              </TooltipTrigger>
              <TooltipContent side="top" className="block max-w-sm text-pretty">
                <span className="mb-0.5 block font-semibold">Line {i + 1}</span>
                {change && <span className="block">{changed!.note}</span>}
                {here?.map((mark, j) => <span key={j} className="block"><strong>{WHO[mark.tone]}:</strong> {mark.note}</span>)}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}
