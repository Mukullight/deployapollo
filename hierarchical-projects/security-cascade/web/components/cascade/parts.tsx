"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownRight, ChevronDown, ArrowUpRight, BellOff, CircleAlert, CircleCheck, CircleSlash, Info, Loader, ShieldAlert, ShieldCheck, Siren } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { METRIC, OUTCOME, STATUS } from "@/lib/format";
import type { Outcome, Status } from "@/lib/types";
import { InfoButton, Named, topicId, WithInfo } from "./info";

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2", className)} aria-hidden>
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-live opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-live" />
    </span>
  );
}

const TONE = {
  live: "border-live/50 bg-live/10 text-foreground",
  good: "border-caught/40 bg-caught/10 text-foreground",
  bad: "border-missed/40 bg-missed/10 text-foreground",
  quiet: "border-border bg-muted text-muted-foreground",
};
const ICON = { live: Loader, good: CircleCheck, bad: CircleAlert, quiet: CircleSlash };

export function StatusBadge({ status }: { status: Status }) {
  const { label, tone } = STATUS[status];
  const Icon = ICON[tone];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", TONE[tone])}>
      {tone === "live" ? <LiveDot /> : <Icon className={cn("size-3.5", tone === "good" && "text-caught", tone === "bad" && "text-missed")} />}
      {label}
    </Badge>
  );
}

/**
 * A field's name with its "?". With htmlFor it is the field's label: the "?" stays outside the label, so selecting the
 * name goes to the field and not to the "?".
 */
export function FieldName({ name, htmlFor, className, ...info }: { name: string; htmlFor?: string; about?: React.ReactNode; topic?: string; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-xs font-medium", className)}>
      {htmlFor ? <label htmlFor={htmlFor}>{name}</label> : name}
      <InfoButton name={name} {...info} />
    </span>
  );
}

/** A titled card. Its "?" is named after the title; name says what to call it when the title is not plain text or holds data. */
export function Section({ id, title, name = typeof title === "string" ? title : undefined, topic, description, actions, children, className, contentClassName, fold }: {
  id?: string; title: React.ReactNode; name?: string; topic?: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode;
  className?: string; contentClassName?: string;
  /** Starts folded behind a Show button: for reference material that most visits don't need. */
  fold?: boolean;
}) {
  const [open, setOpen] = useState(!fold);
  return (
    <Card id={id} className={cn("min-w-0 scroll-mt-20 gap-4", className)}>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-1.5 text-[15px]">{title}{name && <InfoButton name={name} topic={topic} />}</CardTitle>
          {description && <CardDescription className="text-pretty">{description}</CardDescription>}
        </div>
        {(actions || fold) && (
          <div className="flex flex-wrap items-center gap-2">
            {open && actions}
            {fold && (
              <WithInfo inline name={open ? "Hide" : "Show"} topic="show-or-hide"><button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted">
                {open ? "Hide" : "Show"} <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
              </button></WithInfo>
            )}
          </div>
        )}
      </CardHeader>
      {open && <CardContent className={cn("min-w-0", contentClassName)}>{children}</CardContent>}
    </Card>
  );
}

/** A measure's name in a table heading, with what it measures and which way is better. */
export function MetricName({ metric, name = METRIC[metric].label }: { metric: string; name?: string }) {
  const { label, help, better } = METRIC[metric];
  return <Named name={name} topic={topicId(label)} about={`${help}. ${better === "higher" ? "Higher" : "Lower"} is better.`} />;
}

/**
 * A headline number, with how it moved against a reference and whether that is good. Hovering shows what it means;
 * with href the whole tile opens the samples behind the number.
 */
export function StatTile({ label, topic, value, help, delta, better, note, against = "fast monitors alone", href, go, onNavigate }: {
  label: string; topic?: string; value: string; help?: string; delta?: number | null; better?: "higher" | "lower"; note?: React.ReactNode; against?: string;
  href?: string; go?: string; onNavigate?: () => void;
}) {
  const shown = delta == null || !Number.isFinite(delta) ? null : delta;
  const good = shown != null && shown !== 0 && (better === "higher" ? shown > 0 : shown < 0);
  const moved = shown != null && Math.abs(shown) >= 0.0005;
  const body = (
    <>
      <div className="pr-5 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tracking-tight tabular">{value}</div>
      {moved && (
        <div className={cn("flex items-center gap-1 text-xs", good ? "text-caught" : "text-missed")}>
          {shown > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
          <span className="font-medium">{shown > 0 ? "+" : ""}{(shown * 100).toFixed(1)} pts</span>
          <span className="text-muted-foreground">vs. {against}</span>
        </div>
      )}
      {note && <div className="text-xs text-muted-foreground">{note}</div>}
    </>
  );
  const tip = (
    <>
      <span className="block font-semibold">{label}: {value}</span>
      {help && <span className="mt-0.5 block">{help}</span>}
      {moved && <span className="mt-0.5 block">{good ? "Better" : "Worse"} than {against} by {Math.abs(shown * 100).toFixed(1)} points ({better} is better).</span>}
      {href && <span className="mt-1 block opacity-70">{go ?? "Select to see the samples behind it"}</span>}
    </>
  );
  const box = "block h-full min-w-0 space-y-1 rounded-xl bg-card px-4 py-4 text-card-foreground ring-1 ring-foreground/10 transition-shadow outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <WithInfo name={label} topic={topic} about={help} className="min-w-0">
    <Tooltip>
      <TooltipTrigger render={href ? <Link href={href} onClick={onNavigate} /> : <div tabIndex={0} />}
        className={cn(box, href ? "cursor-pointer hover:ring-foreground/30 hover:shadow-sm" : "cursor-help hover:ring-foreground/20")}>
        {body}
      </TooltipTrigger>
      <TooltipContent className="block max-w-xs text-pretty">{tip}</TooltipContent>
    </Tooltip>
    </WithInfo>
  );
}

const OUTCOME_ICON = { caught: ShieldAlert, "false-alarm": Siren, missed: BellOff, quiet: ShieldCheck };

/** An outcome with its icon, colour and word, so it never rests on colour alone. */
export function OutcomeBadge({ outcome, className }: { outcome: Outcome; className?: string }) {
  const Icon = OUTCOME_ICON[outcome];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap", className)}>
      <Icon className="size-3.5 shrink-0" style={{ color: OUTCOME[outcome].color === "var(--quiet)" ? "var(--muted-foreground)" : OUTCOME[outcome].color }} aria-hidden />
      {OUTCOME[outcome].label}
    </span>
  );
}

export function Empty({ title, children, icon: Icon = Info }: { title: string; children?: React.ReactNode; icon?: typeof Info }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
      <Icon className="size-5 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-md text-sm text-pretty text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Meter({ value, className, color }: { value: number; className?: string; color?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar"
      aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(2, value * 100)}%`, background: color }} />
    </div>
  );
}

export function Swatch({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)} style={{ background: color }} aria-hidden />;
}

/** A small "Vulnerable" or "Secure" label, with its colour beside the word. */
export function Label({ vulnerable }: { vulnerable: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <Swatch color={vulnerable ? "var(--series-5)" : "var(--reference)"} />
      {vulnerable ? "Vulnerable" : "Secure"}
    </span>
  );
}

/** A score from 0 to 1 as a thin bar and its value. */
export function ScoreBar({ value, threshold, color = "var(--series-1)", className }: { value: number | null | undefined; threshold?: number; color?: string; className?: string }) {
  const v = value ?? 0;
  return (
    <span className={cn("inline-flex w-full items-center gap-2", className)}>
      <span className="relative h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${v * 100}%`, background: value == null ? "transparent" : color, minWidth: v > 0 ? 2 : 0 }} />
        {threshold != null && <span className="absolute inset-y-[-2px] w-0.5 bg-foreground/60" style={{ left: `calc(${threshold * 100}% - 1px)` }} aria-hidden />}
      </span>
      <span className="w-9 text-right font-mono text-[11px] text-muted-foreground tabular-nums">{value == null ? "–" : v.toFixed(2)}</span>
    </span>
  );
}
