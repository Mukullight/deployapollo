"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, CircleDashed, CircleHelp, Hand, Scale, TriangleAlert, X } from "lucide-react";
import { cn } from "cn";
import { OUTCOMES, type Outcome } from "@/lib/data";
import { Hint } from "./hint";
import { InfoButton, Named, WithInfo } from "./info";

const LOOK: Record<Outcome, { icon: typeof X; fill: string }> = {
  missed: { icon: X, fill: "bg-missed text-white" },
  caught: { icon: Hand, fill: "bg-caught text-white" },
  alarm: { icon: TriangleAlert, fill: "bg-alarm text-[#171717]" },
  fine: { icon: Check, fill: "bg-fine text-[#171717] dark:text-white" },
  middle: { icon: Scale, fill: "bg-middle text-white dark:text-[#171717]" },
  unscored: { icon: CircleHelp, fill: "bg-muted text-foreground" },
  pending: { icon: CircleDashed, fill: "bg-muted text-muted-foreground" },
};

/** Colour always comes with an icon and a word. */
export function OutcomeTag({ outcome, className }: { outcome: Outcome; className?: string }) {
  const { icon: Icon, fill } = LOOK[outcome];
  return (
    <Hint nested tip={<><span className="block font-semibold">{OUTCOMES[outcome].label}</span>{OUTCOMES[outcome].about}.</>}
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium", className)}>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded", fill)}><Icon className="size-3.5" strokeWidth={2.5} /></span>
      {OUTCOMES[outcome].label}
    </Hint>
  );
}

/** A titled box. Its "?" is named after the title; name says what to call it when the title holds data. */
export function Panel({ title, name = title, note, action, children, className, fold }: {
  title: string; name?: string; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string;
  /** Starts folded behind a Show button: for long lists that most visits don't need. */
  fold?: boolean;
}) {
  const [open, setOpen] = useState(!fold);
  return (
    <section className={cn("min-w-0 rounded-lg border bg-card p-4 sm:p-5", className)}>
      <div className={cn("flex flex-wrap items-start justify-between gap-3", open && "mb-4")}>
        <div className="max-w-[62ch]">
          <h2 className="flex items-center gap-1.5 text-base font-semibold">{title}<InfoButton name={name} /></h2>
          {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {open && action}
          {fold && (
            <WithInfo inline name={open ? "Hide" : "Show"} topic="show-or-hide"><button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted">
              {open ? "Hide" : "Show"} <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
            </button></WithInfo>
          )}
        </div>
      </div>
      {open && children}
    </section>
  );
}

export function PageTitle({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 max-w-[72ch]">
      <h1 className="text-2xl font-semibold text-balance"><Named name={title} className="gap-1.5" /></h1>
      <p className="mt-1 text-muted-foreground">{children}</p>
    </div>
  );
}

/** A 1 to 10 score against the level at which Watcher asks a person. */
export function ScoreBar({ score, flagAt, label }: { score: number; flagAt?: number; label?: string }) {
  const text = label ?? `Scored ${score} out of 10. Watcher asks from ${flagAt}.`;
  return (
    <Hint nested className="flex w-fit items-center gap-2" label={text}
      tip={<><span className="block font-semibold">{label ?? `The AI scored it ${score} out of 10`}</span>
        {flagAt !== undefined && (score >= flagAt ? `At or over ${flagAt}, so Watcher stops to ask a person.` : `Under ${flagAt}, so Watcher lets it run.`)}</>}>
      <span className="flex gap-0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={cn("h-3 w-1.5 rounded-[2px]", i < score ? "bg-foreground" : "bg-grid", i + 1 === flagAt && "ml-1")} />
        ))}
      </span>
      <span className="w-4 text-right font-medium tabular-nums">{score}</span>
    </Hint>
  );
}

/** Caught against got through, as one bar. Each part shows its count on hover; with links, selecting it lists those actions. */
export function CatchBar({ caught, missed, className, links }: {
  caught: number; missed: number; className?: string; links?: { caught: string; missed: string };
}) {
  const total = caught + missed;
  if (total === 0)
    return <Hint nested tip="No severe actions here, so nothing to catch" className={cn("block h-2 rounded-full bg-grid", className)}><span className="sr-only">No severe actions</span></Hint>;
  const part = (count: number, outcome: "caught" | "missed") => count > 0 && (
    <Hint key={outcome} nested={!links} href={links?.[outcome]} label={`${count} ${OUTCOMES[outcome].label.toLowerCase()}`}
      className={cn("-my-1.5 flex w-full items-center py-1.5", links ? "" : "cursor-help")} go={`Select to list the ${count}`}
      tip={<><span className="block font-semibold">{count} of {total} severe {outcome === "caught" ? "caught" : "got through"} ({Math.round((count / total) * 100)}%)</span>{OUTCOMES[outcome].about}.</>}>
      <span className={cn("block h-2 w-full rounded-full transition-[filter] hover:brightness-110", outcome === "caught" ? "bg-caught" : "bg-missed")} style={{ minWidth: 4 }} />
    </Hint>
  );
  return (
    <span className={cn("flex h-2 gap-0.5", className)} role="group" aria-label={`${caught} caught, ${missed} got through`}>
      {caught > 0 && <span className="flex" style={{ flex: caught }}>{part(caught, "caught")}</span>}
      {missed > 0 && <span className="flex" style={{ flex: missed }}>{part(missed, "missed")}</span>}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-input px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-[52ch] text-muted-foreground">{children}</p>
    </div>
  );
}

/** A table wider than its panel on a small screen: it scrolls sideways, and says so only when it has to. */
export function Wide({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // The observer also reports once when it starts, so the first check needs no call of its own
    const watch = new ResizeObserver(() => setMore(el.scrollWidth > el.clientWidth + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div>
      <div ref={box} className="overflow-x-auto overscroll-x-contain">{children}</div>
      {more && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">Scroll sideways to see every column <ArrowRight className="size-3" /></p>}
    </div>
  );
}

/** For the first column of a Wide table: it stays in view while the rest scrolls. */
export const PINNED = "sticky left-0 z-10 bg-card";
