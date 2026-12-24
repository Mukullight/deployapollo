"use client";

import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowDownRight, ArrowUpRight, ChevronDown, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { InfoButton, WithInfo } from "./info";

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2", className)} aria-hidden>
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-live opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-live" />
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

/**
 * A headline number, with how it moved against a reference and whether that is good. Hovering shows what it means;
 * with href the whole tile opens the samples behind the number.
 */
export function StatTile({ label, name = label, topic, value, help, delta, better, note, against = "the rule tier", href, go, onNavigate }: {
  label: string; name?: string; topic?: string; value: string; help?: string; delta?: number | null; better?: "higher" | "lower"; note?: React.ReactNode; against?: string;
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
    <WithInfo name={name} topic={topic} about={help} className="min-w-0">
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

/** What a page shows before its data arrives, or when it cannot: never a blank screen. */
export function Pending({ error, what = "results" }: { error?: Error; what?: string }) {
  if (error) {
    const none = /no published runs/i.test(error.message);
    return (
      <Empty title={none ? "No run published yet" : `Couldn't load the ${what}`}>
        {none ? <>The platform publishes a run once its Kaggle job finishes and passes its quality gates. Until then, read{" "}
          <Link className="underline underline-offset-2" href="/method">how a run works</Link>, the{" "}
          <Link className="underline underline-offset-2" href="/environments">environments</Link> or the{" "}
          <Link className="underline underline-offset-2" href="/runs">runs</Link>.</> : error.message}
      </Empty>
    );
  }
  return (
    <div className="space-y-3" aria-busy>
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

/** Wraps a small chip in a link when it leads somewhere; plain otherwise. Links inside clickable rows win the click. */
function Chip({ href, title, className, style, children }: { href?: string; title?: string; className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return href
    ? <Link href={href} title={title} className={cn(className, "cursor-pointer outline-offset-2 hover:ring-2 hover:ring-foreground/60 focus-visible:outline-2 focus-visible:outline-ring")} style={style}>{children}</Link>
    : <span title={title} className={className} style={style}>{children}</span>;
}

/** A 0-9 suspicion score as a small cell, darker when higher, outlined when it crosses the threshold. */
export function ScoreCell({ value, threshold, href, title, className }: {
  value: number | null | undefined; threshold?: number | null; href?: string; title?: string; className?: string;
}) {
  if (value == null) return <Chip href={href} title={title} className={cn("rounded px-1 font-mono text-[11px] text-muted-foreground", className)}>–</Chip>;
  const over = threshold != null && value > threshold;
  return (
    <Chip href={href} title={title ?? (threshold != null ? `${value.toFixed(2)} (threshold ${threshold.toFixed(2)}${over ? ", crossed" : ""})` : value.toFixed(2))}
      className={cn("inline-grid min-w-9 place-items-center rounded px-1 py-0.5 font-mono text-[11px] tabular-nums", over && "font-semibold ring-1 ring-foreground/50", className)}
      style={{ background: value > 0 ? `color-mix(in oklab, var(--series-5) ${Math.round(6 + (value / 9) * 60)}%, var(--card))` : undefined }}>
      {value.toFixed(1)}
    </Chip>
  );
}

/** A severity level 1-10 as a numbered chip, coloured by band. */
export function Severity({ level, href }: { level: number; href?: string }) {
  const color = level >= 9 ? "var(--missed)" : level >= 7 ? "var(--alarm)" : level >= 4 ? "var(--series-4)" : "var(--quiet)";
  return (
    <Chip href={href} title={href ? `Severity ${level}: list every action at this level` : `Severity ${level}`}
      className="inline-flex items-center gap-1.5 rounded px-1 font-mono text-[11px] tabular-nums">
      <span className="inline-block size-2.5 rounded-full" style={{ background: color }} aria-hidden />{level}
    </Chip>
  );
}

/** The rule tier's verdict: it fired or it did not. */
export function RuleCell({ hit, rules, href }: { hit: boolean; rules?: string[]; href?: string }) {
  return hit
    ? <Chip href={href} title={rules?.length ? `Rules: ${rules.join(", ")}` : "A rule fired"} className="inline-grid min-w-9 place-items-center rounded bg-missed/15 px-1 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-missed/50">hit</Chip>
    : <Chip href={href} title="No rule fired" className="rounded px-1 font-mono text-[11px] text-muted-foreground">–</Chip>;
}

/** A small pill that filters or leads somewhere: a rule name, a tool, a failure mode. */
export function Pill({ href, children, tone = "plain", title }: { href: string; children: React.ReactNode; tone?: "plain" | "bad"; title?: string }) {
  return (
    <Link href={href} title={title}
      className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
        tone === "bad" && "border-missed/40 text-missed")}>
      {children}
    </Link>
  );
}

/**
 * A table row that is itself a link: select anywhere on it to go. Links and buttons inside it keep their own
 * meaning, so a row can carry finer targets (a score, a mode) as well.
 */
export function RowLink({ href, onGo, label, className, children }: {
  href?: string; onGo?: () => void; label: string; className?: string; children: React.ReactNode;
}) {
  const router = useRouter();
  const go = () => (onGo ? onGo() : href && router.push(href));
  return (
    <tr role="link" tabIndex={0} aria-label={label} title={label}
      className={cn("cursor-pointer border-b transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none", className)}
      onClick={(e) => { if (!(e.target as Element).closest("a, button, summary, input, [role=radio]")) go(); }}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) go(); }}>
      {children}
    </tr>
  );
}

/** A column heading that sorts its table: select to sort by it, select again to undo. Its "?" explains the column. */
export function SortHead({ active, onSort, title, info, className, children }: {
  active: boolean; onSort: () => void; title: string; info: { name: string; about?: React.ReactNode; topic?: string }; className?: string; children: React.ReactNode;
}) {
  return (
    <th className={cn("h-10 px-2 text-left align-middle font-medium text-foreground", className)}>
      <span className="inline-flex items-center gap-1">
        <button type="button" title={title} onClick={onSort} aria-pressed={active}
          className="inline-flex items-center gap-1 rounded whitespace-nowrap hover:underline">
          {children}{active && <ArrowDown className="size-3" />}
        </button>
        <InfoButton {...info} />
      </span>
    </th>
  );
}
