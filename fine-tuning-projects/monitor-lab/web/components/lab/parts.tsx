"use client";

import { cn } from "cn";
import { ArrowDownRight, ArrowUpRight, CircleAlert, CircleCheck, CircleSlash, Info, Loader } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCatalog } from "@/lib/api";
import { METHOD, METRIC, STATUS } from "@/lib/format";
import type { MethodId, Status } from "@/lib/types";
import { Hint } from "./hint";
import { InfoButton, Named } from "./info";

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

const STATUS_ABOUT: Record<Status, string> = {
  sending: "Uploading the data and the job to Kaggle.",
  queued: "Waiting for Kaggle to lend a T4. This can take seconds or most of an hour.",
  running: "Training or testing on a Kaggle T4 now. Results arrive line by line.",
  done: "Finished: every stage trained and every model tested.",
  failed: "Stopped with an error. What it reported before is kept.",
  stopped: "Stopped by hand. What it reported before is kept.",
};

export function StatusBadge({ status, detail }: { status: Status; detail?: string }) {
  const { label, tone } = STATUS[status];
  const Icon = ICON[tone];
  return (
    <Hint nested tip={<><span className="block font-semibold">{label}</span>{STATUS_ABOUT[status]}{detail && <span className="mt-1 block line-clamp-4">{detail}</span>}</>} className="inline-flex">
      <Badge variant="outline" className={cn("gap-1.5 font-medium", TONE[tone])}>
        {tone === "live" ? <LiveDot /> : <Icon className={cn("size-3.5", tone === "good" && "text-caught", tone === "bad" && "text-missed")} />}
        {label}
      </Badge>
    </Hint>
  );
}

export function MethodChips({ methods, className }: { methods: MethodId[]; className?: string }) {
  const { data: catalog } = useCatalog();
  if (!methods.length)
    return <Hint nested tip="No training: the base model is tested as a monitor with every rule written into its instructions." className={cn("text-xs text-muted-foreground", className)}>Prompted only</Hint>;
  return (
    <span className={cn("flex flex-wrap items-center gap-1 text-xs", className)}>
      {methods.map((method, index) => {
        const info = catalog?.methods.find((m) => m.id === method);
        return (
          <span key={index} className="flex items-center gap-1">
            {index > 0 && <span className="text-muted-foreground">→</span>}
            <Hint nested className="rounded-md bg-secondary px-1.5 py-0.5 font-medium"
              tip={<><span className="block font-semibold">Stage {index + 1}: {info?.label ?? METHOD[method]}</span>{info ? <>{info.summary}<span className="mt-1 block">Trains on: {info.data}</span></> : "One stage of the recipe."}</>}>
              {METHOD[method]}
            </Hint>
          </span>
        );
      })}
    </span>
  );
}

/** A titled card. Its "?" is named after the title; name says what to call it when the title is not plain text or holds data. */
export function Section({ title, name = typeof title === "string" ? title : undefined, description, actions, children, className, contentClassName }: {
  title: React.ReactNode; name?: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode;
  className?: string; contentClassName?: string;
}) {
  return (
    <Card className={cn("min-w-0 gap-4", className)}>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-1.5 text-[15px]">{title}{name && <InfoButton name={name} />}</CardTitle>
          {description && <CardDescription className="text-pretty">{description}</CardDescription>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </CardHeader>
      <CardContent className={cn("min-w-0", contentClassName)}>{children}</CardContent>
    </Card>
  );
}

/** A measure's name in a table heading, with what it measures and which way is better. */
export function MetricName({ metric, name = METRIC[metric].label }: { metric: string; name?: string }) {
  const { help, better } = METRIC[metric];
  return <Named name={name} about={`${help}. ${better === "higher" ? "Higher" : "Lower"} is better.`} />;
}

/** A headline number, with how it moved against a reference and whether that is good. */
/** delta is a difference of shares ("points") or a ratio to the prompted model ("ratio", shown as a percent change). */
export function StatTile({ label, value, help, delta, deltaKind = "points", better, note, href }: {
  label: string; value: string; help?: string; delta?: number | null; deltaKind?: "points" | "ratio"; better?: "higher" | "lower";
  note?: React.ReactNode; href?: string;
}) {
  const shown = delta == null || !Number.isFinite(delta) ? null : deltaKind === "ratio" ? delta - 1 : delta;
  const good = shown != null && shown !== 0 && (better === "higher" ? shown > 0 : shown < 0);
  return (
    <Card className={cn("min-w-0 gap-1 py-4", href && "transition-colors hover:border-primary/60 hover:bg-accent/40")}>
      <CardContent className="space-y-1 px-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {label}
          <InfoButton name={label} about={help && `${help}.`} />
        </div>
        <Hint href={href} go="Select to open the run's evaluation" className={cn("block w-fit text-2xl font-semibold tracking-tight", href && "hover:underline")}
          tip={<><span className="block font-semibold">{label}: {value}</span>{help ? `${help}.` : ""}{shown != null && ` ${formatDelta(shown, deltaKind)} against the prompted base model, which is ${good ? "better" : shown === 0 ? "no change" : "worse"}.`}{" "}
            {better && `${better === "higher" ? "Higher" : "Lower"} is better.`}</>}>
          {value}
        </Hint>
        {shown != null && (
          <div className={cn("flex flex-wrap items-center gap-x-1 text-xs", good ? "text-caught" : shown === 0 ? "text-muted-foreground" : "text-missed")}>
            <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium">
              {shown > 0 ? <ArrowUpRight className="size-3.5 shrink-0" /> : <ArrowDownRight className="size-3.5 shrink-0" />}
              {formatDelta(shown, deltaKind)}
            </span>
            <span className="whitespace-nowrap text-muted-foreground">vs. prompted</span>
          </div>
        )}
        {note && <div className="text-xs text-muted-foreground">{note}</div>}
      </CardContent>
    </Card>
  );
}

function formatDelta(change: number, kind: "points" | "ratio") {
  const sign = change > 0 ? "+" : "";
  return kind === "ratio" ? `${sign}${Math.round(change * 100)}%` : `${sign}${(change * 100).toFixed(1)} pts`;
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

export function Meter({ value, className, label }: { value: number; className?: string; label?: string }) {
  return (
    <Hint nested tip={`${label ?? "Progress"}: ${Math.round(value * 100)}% done`} className={cn("-my-1 block py-1", className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar"
        aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(2, value * 100)}%` }} />
      </div>
    </Hint>
  );
}

export function Swatch({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)} style={{ background: color }} aria-hidden />;
}
