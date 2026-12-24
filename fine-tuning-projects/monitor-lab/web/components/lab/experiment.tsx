"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { Bell, Check, CircleAlert, CircleDot, Clock, History, Loader, Lock, Mail, Plus, RefreshCcw, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError, post, put, useExperiment, useNotifications } from "@/lib/api";
import { when } from "@/lib/format";
import type { Experiment, ExperimentStage, Notification, StageKey } from "@/lib/types";
import { Hint } from "./hint";
import { WithInfo } from "./info";

const ICON = { waiting: Lock, open: CircleDot, approved: Check, changed: RefreshCcw, running: Loader, failed: CircleAlert };
const TONE = {
  waiting: "border-border text-muted-foreground",
  open: "border-primary bg-primary/10 text-foreground",
  approved: "border-caught/50 bg-caught/10 text-foreground",
  changed: "border-alarm/60 bg-alarm/10 text-foreground",
  running: "border-live/60 bg-live/10 text-foreground",
  failed: "border-missed/50 bg-missed/10 text-foreground",
};
const STATUS_TEXT = {
  waiting: "Waiting for the stage before it", open: "Open: work on it, then approve", approved: "Approved",
  changed: "Changed since it was approved: approve again", running: "Running on Kaggle", failed: "Failed: see the run",
};

export function stageHref(stage: ExperimentStage) {
  if (stage.key === "evaluation" && stage.run_id) return `/runs/${stage.run_id}?tab=evaluation`;
  if (stage.key === "training" && stage.run_id) return `/runs/${stage.run_id}`;
  return stage.href;
}

/** The experiment's stages, in order, under the top bar of every page. */
export function StageBar() {
  const { data: exp } = useExperiment();
  const path = usePathname();
  if (!exp) return <div className="h-12 border-b" />;
  return (
    <nav aria-label="Experiment stages" className="border-b bg-card/60 px-4 py-2 md:px-6">
      <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]">
        <ExperimentMenu exp={exp} />
        <ol className="flex items-center gap-1">
          {exp.stages.map((stage, i) => {
            const Icon = ICON[stage.status];
            const href = stageHref(stage);
            const here = href.split("?")[0] === path || (stage.key === "evaluation" && path.startsWith("/runs/") && stage.run_id && path.includes(stage.run_id));
            return (
              <li key={stage.key} className="flex items-center gap-1">
                {i > 0 && <span className={cn("hidden h-px w-1.5 shrink-0 2xl:block", stage.status === "waiting" ? "bg-border" : "bg-primary/60")} aria-hidden />}
                <WithInfo inline name={stage.title} topic={`stage-${stage.key}`}><Hint href={href} side="bottom" go="Select to open this stage"
                  tip={<><span className="block font-semibold">{i + 1}. {stage.title} · {STATUS_TEXT[stage.status]}</span>{stage.about}{stage.note && <span className="mt-1 block">{stage.note}</span>}{stage.approved_at && <span className="mt-1 block text-muted-foreground">Approved {when(stage.approved_at)}</span>}</>}
                  className={cn("flex items-center gap-1 rounded-full border px-2 py-1 text-xs whitespace-nowrap transition-colors hover:bg-muted", TONE[stage.status], here && "ring-2 ring-primary/40")}>
                  <Icon className={cn("size-3.5", stage.status === "running" && "animate-spin", stage.status === "approved" && "text-caught")} />
                  <span className="font-medium">{stage.title}</span>
                </Hint></WithInfo>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

function ExperimentMenu({ exp }: { exp: Experiment }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { mutate } = useExperiment();
  async function fromRuns() {
    try {
      await post("/api/experiments/from-runs", { name: "Earlier runs" });
      toast.success("Experiment built from the earlier runs. It opens at their evaluation; no new run needed.");
      setOpen(false);
      mutate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No finished run to start from");
    }
  }
  async function create() {
    try {
      await post("/api/experiments", { name: name || "Experiment", keep_drafts: true });
      toast.success("New experiment started from the current choices. Approve each stage again.");
      setOpen(false);
      setName("");
      mutate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start an experiment");
    }
  }
  return (
    <>
      <WithInfo inline name="Experiments" className="shrink-0">
        <Button size="sm" variant="ghost" className="gap-1.5 px-2 text-xs" onClick={() => setOpen(true)} title="Experiments">
          <span className="max-w-28 truncate font-semibold">{exp.name}</span>
          {exp.finished && <Badge variant="outline" className="border-caught/50 text-[10px]">complete</Badge>}
        </Button>
      </WithInfo>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-full sm:max-w-md" showCloseButton={false}>
          <ClosePanel />
          <SheetHeader className="pr-20">
            <SheetTitle>Experiments</SheetTitle>
            <SheetDescription>An experiment is one pass through the stages. Every change is saved on this computer as you make it.</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-4">
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">Start a new experiment</p>
              <p className="text-xs text-muted-foreground">It starts from the current data, policy and recipe; each stage needs approving again.</p>
              <div className="flex gap-2">
                <WithInfo inline name="Experiment name" className="min-w-0 flex-1">
                  <Input aria-label="Experiment name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Strict policy, 1.5B coder" className="h-8" />
                </WithInfo>
                <WithInfo inline on name="Start a new experiment"><Button size="sm" className="h-8" onClick={create}><Plus /> Start</Button></WithInfo>
              </div>
            </div>
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">Use earlier results</p>
              <p className="text-xs text-muted-foreground">Builds an experiment from the runs that already finished: the most accurate trained run&apos;s data, policy and recipe count as approved, and it opens at that run&apos;s evaluation. Nothing is sent to Kaggle.</p>
              <WithInfo inline name="From earlier runs" className="w-fit"><Button size="sm" variant="outline" onClick={fromRuns}><History /> From earlier runs</Button></WithInfo>
            </div>
            <ExperimentList current={exp.id} onPick={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** The close button of a side panel. */
function ClosePanel() {
  return (
    <WithInfo beside name="Close the panel" className="absolute top-3 right-3 z-10">
      <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label="Close" title="Close (Esc)" />}><X /></SheetClose>
    </WithInfo>
  );
}

function ExperimentList({ current, onPick }: { current: string; onPick: () => void }) {
  const [list, setList] = useState<Experiment[] | null>(null);
  const { mutate } = useExperiment();
  useEffect(() => {
    fetch("/api/experiments").then((r) => r.json()).then(setList).catch(() => setList([]));
  }, [current]);
  if (!list) return null;
  return (
    <ul className="space-y-2">
      {list.map((e) => {
        const done = e.stages.filter((s) => s.status === "approved").length;
        return (
          <li key={e.id}>
            <WithInfo name={e.name} topic="pick-an-experiment" corner="top-4 right-3"
              about={e.id === current ? "The experiment on screen now." : `Switches to this experiment: its data, policy and recipe replace the ones on screen. ${done} of ${e.stages.length} stages are approved.`}><button type="button" disabled={e.id === current}
              onClick={async () => { await post(`/api/experiments/${e.id}/select`, {}); mutate(); onPick(); }}
              className={cn("w-full rounded-lg border p-3 text-left text-sm hover:bg-muted", e.id === current && "border-primary bg-accent")}>
              <span className="flex items-center justify-between gap-2"><span className="font-medium">{e.name}</span><span className="shrink-0 pr-6 text-xs text-muted-foreground">{when(e.created)}</span></span>
              <span className="mt-1 block text-xs text-muted-foreground">{done} of {e.stages.length} stages approved · {e.runs.length} run{e.runs.length === 1 ? "" : "s"}</span>
            </button></WithInfo>
          </li>
        );
      })}
    </ul>
  );
}

/** Saves a page's choices to the experiment as they change, a moment after the last change. */
export function useAutosave(key: "data" | "policy" | "recipe" | "compare", value: unknown, enabled = true) {
  const { mutate } = useExperiment();
  const last = useRef<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled || value == null) return;
    const body = JSON.stringify(value);
    if (last.current === null) {
      last.current = body; // the value loaded from the server; nothing to save yet
      return;
    }
    if (body === last.current) return;
    const timer = setTimeout(async () => {
      try {
        await put(`/api/experiment/drafts/${key}`, value);
        last.current = body;
        setSaved(Date.now());
        mutate();
      } catch {
        /* the next change tries again */
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [key, value, enabled, mutate]);
  return saved;
}

/** The approval card of a stage: its status, and the button that approves it and opens the next one. */
export function ApproveCard({ stage, snapshot, disabled, reason, next, extra, onApproved }: {
  stage: StageKey; snapshot: unknown; disabled?: boolean; reason?: string; next?: string; extra?: React.ReactNode;
  onApproved?: (exp: Experiment) => void;
}) {
  const { data: exp, mutate } = useExperiment();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const state = exp?.stages.find((s) => s.key === stage);
  const index = exp?.stages.findIndex((s) => s.key === stage) ?? 0;
  const following = exp?.stages[index + 1];
  const earlier = exp?.stages.slice(0, index).filter((s) => ["data", "policy"].includes(s.key) && s.status !== "approved") ?? [];
  if (!exp || !state) return null;
  const Icon = ICON[state.status];

  async function approve() {
    setBusy(true);
    try {
      const updated = await post<Experiment>(`/api/experiment/approve/${stage}`, { snapshot });
      mutate(updated, { revalidate: false });
      toast.success(`${state!.title} approved${following ? `. Next: ${following.title}` : ""}`);
      onApproved?.(updated);
      if (following && next !== "stay") router.push(next ?? stageHref(updated.stages[index + 1]));
    } catch (error) {
      toast.error(error instanceof ApiError || error instanceof Error ? error.message : "Could not approve");
    }
    setBusy(false);
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3", TONE[state.status])}>
      <div className="flex min-w-0 items-start gap-3">
        <Icon className={cn("mt-0.5 size-4 shrink-0", state.status === "approved" && "text-caught", state.status === "running" && "animate-spin")} />
        <div className="min-w-0 space-y-0.5 text-sm">
          <p className="font-medium">Stage {index + 1} · {state.title}: {STATUS_TEXT[state.status].split(":")[0]}</p>
          <p className="text-xs text-pretty text-muted-foreground">
            {earlier.length ? <>Approve {earlier.map((s, i) => <span key={s.key}>{i > 0 && " and "}<Link className="underline" href={s.href}>{s.title}</Link></span>)} first. </> : null}
            {state.status === "approved" && state.approved_at ? `Approved ${when(state.approved_at)}. Changing anything here asks for approval again. ` : ""}
            {state.status === "changed" ? "What you see differs from what was approved. " : ""}
            {following ? `Approving opens ${following.title} and sends a notification.` : "Approving completes the experiment."}
            {reason ? ` ${reason}` : ""}
          </p>
          {extra}
        </div>
      </div>
      <WithInfo inline on name="Approve" className="shrink-0">
        <Button onClick={approve} disabled={busy || disabled || earlier.length > 0}>
          <Send /> {busy ? "Approving…" : state.status === "approved" ? "Approve again" : following ? `Approve → ${following.title}` : "Approve and finish"}
        </Button>
      </WithInfo>
    </div>
  );
}

/** Bell in the top bar: unread count, the list, and where notifications go. Also shows a toast for each new one. */
export function NotificationBell() {
  const { data, mutate } = useNotifications();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const seen = useRef<number | null>(null);
  const items = data?.items ?? [];
  const newest = items.at(-1)?.id ?? 0;

  useEffect(() => {
    if (!data) return;
    if (seen.current === null) {
      seen.current = newest;
      return;
    }
    for (const note of (data.items ?? []).filter((n) => n.id > (seen.current ?? 0))) {
      const show = note.level === "error" ? toast.error : note.level === "success" ? toast.success : toast.info;
      show(note.title, {
        description: note.body, duration: 12000,
        action: note.href ? { label: "Open", onClick: () => router.push(note.href!) } : undefined,
      });
    }
    seen.current = newest;
  }, [data, newest, router]);

  async function readAll() {
    await post("/api/notifications/read", { up_to: newest });
    mutate();
  }

  return (
    <>
      <WithInfo beside name="Notifications"><Button variant="ghost" size="icon" aria-label={`Notifications${data?.unread ? `, ${data.unread} unread` : ""}`} title="Notifications"
        onClick={() => setOpen(true)} className="relative">
        <Bell />
        {Boolean(data?.unread) && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-missed px-1 text-[10px] font-semibold text-white">{Math.min(99, data!.unread)}</span>
        )}
      </Button></WithInfo>
      <Sheet open={open} onOpenChange={(next) => { setOpen(next); if (!next && data?.unread) readAll(); }}>
        <SheetContent className="w-full sm:max-w-md" showCloseButton={false}>
          <ClosePanel />
          <SheetHeader className="pr-20">
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription>Each stage that opens, each run that ends. Kept on this computer.</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 overflow-y-auto px-4 pb-6">
            <Channels channels={data?.channels} />
            {items.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
            <ul className="space-y-2">
              {[...items].reverse().map((note) => <NoteItem key={note.id} note={note} onOpen={() => { setOpen(false); if (note.href) router.push(note.href); }} />)}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function NoteItem({ note, onOpen }: { note: Notification; onOpen: () => void }) {
  const tone = { info: "border-border", success: "border-caught/40", warning: "border-alarm/50", error: "border-missed/50" }[note.level];
  const sent = Object.entries(note.channels).filter(([, v]) => v !== "off");
  return (
    <li>
      <WithInfo name={note.title} topic="notification" corner="top-3.5 right-3" about={note.href ? "Opens the page this notification is about." : "Closes this panel; this notification has no page of its own."}><button type="button" onClick={onOpen} className={cn("w-full space-y-1 rounded-lg border-l-4 border p-3 text-left hover:bg-muted", tone, !note.read && "bg-accent/40")}>
        <span className="flex items-start justify-between gap-2 pr-6 text-sm"><span className="font-medium">{note.title}</span><span className="shrink-0 text-[11px] text-muted-foreground">{when(note.time)}</span></span>
        <span className="block text-xs text-pretty text-muted-foreground">{note.body}</span>
        {sent.length > 0 && (
          <span className="flex flex-wrap gap-1.5 pt-1">
            {sent.map(([channel, result]) => (
              <Badge key={channel} variant="outline" className={cn("text-[10px] font-normal", result.startsWith("failed") && "border-missed/50")} title={result}>
                {channel === "email" ? <Mail className="size-3" /> : <Send className="size-3" />} {channel}: {result.startsWith("failed") ? "failed" : result}
              </Badge>
            ))}
          </span>
        )}
      </button></WithInfo>
    </li>
  );
}

function Channels({ channels }: { channels?: Experiment["notify"] }) {
  const [sending, setSending] = useState(false);
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-xs">
      <p className="font-medium">Where notifications go</p>
      <ul className="space-y-1">
        <li className="flex items-center gap-2"><Check className="size-3.5 text-caught" /> This dashboard (always)</li>
        <li className="flex items-center gap-2">{channels?.email ? <Check className="size-3.5 text-caught" /> : <Clock className="size-3.5 text-muted-foreground" />}
          Email {channels?.email ? `to ${channels.email_to}` : "off: set NOTIFY_SMTP_* and NOTIFY_EMAIL_TO (a Gmail app password works, free)"}</li>
        <li className="flex items-center gap-2">{channels?.ntfy ? <Check className="size-3.5 text-caught" /> : <Clock className="size-3.5 text-muted-foreground" />}
          Phone push {channels?.ntfy ? "via ntfy" : "off: set NOTIFY_NTFY_URL to an ntfy topic (free, no account)"}</li>
      </ul>
      <WithInfo inline name="Send a test" className="w-fit"><Button size="sm" variant="outline" disabled={sending} onClick={async () => {
        setSending(true);
        try { await post("/api/notifications/test", {}); } finally { setSending(false); }
      }}><Send /> Send a test</Button></WithInfo>
    </div>
  );
}
