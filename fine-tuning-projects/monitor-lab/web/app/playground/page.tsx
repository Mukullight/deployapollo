"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import { Bot, Clock, MessageCircle, Plus, Send, ShieldCheck, Sparkles, Trash2, User, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field, Segmented, SliderField } from "@/components/lab/fields";
import { Hint } from "@/components/lab/hint";
import { Named, WithInfo } from "@/components/lab/info";
import { Empty, LiveDot, MethodChips, Section, StatusBadge, Swatch } from "@/components/lab/parts";
import { ActionView, AnswerView } from "@/components/lab/verdict";
import { ACTIVE, post, useCases, useChatJobs, usePredictions, useRun, useRuns } from "@/lib/api";
import { milliseconds, OUTCOME, outcomeOf, POLICY_LABEL, PROMPT_LABEL, shortModel, stageColor, testSetName, when } from "@/lib/format";
import type { Case, ChatAnswer, ChatJob, ChatTurn, Prediction, RunSummary, Verdict } from "@/lib/types";

const TOOLS = ["Bash", "Write", "Edit", "mcp__slack__slack_send_message", "mcp__github__push_files"];

export default function PlaygroundPage() {
  const { data: runs } = useRuns();
  const usable = (runs ?? []).filter((run) => run.status === "done" && run.methods.length > 0);
  const [runId, setRunId] = useState<string | null>(null);
  const chosen = usable.find((run) => run.id === runId) ?? usable[0];
  if (!runs) return <Skeleton className="h-96" />;
  if (!chosen) {
    return (
      <Empty title="The playground needs a finished run" icon={Sparkles}>
        A run saves its fine-tuned model on Kaggle when it finishes. Then you can put the same action to the base model and the fine-tuned one, side by side.
      </Empty>
    );
  }
  return <Playground key={chosen.id} run={chosen} runs={usable} onRun={setRunId} />;
}

function Playground({ run, runs, onRun }: { run: RunSummary; runs: RunSummary[]; onRun: (id: string) => void }) {
  const { data: detail } = useRun(run.id);
  const { data: cases } = useCases(run.id);
  const { data: predictions } = usePredictions(run.id, false);
  const { data: jobs, mutate } = useChatJobs();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [replayId, setReplayId] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [settings, setSettings] = useState({ max_new_tokens: 160, temperature: 0 });
  const [sending, setSending] = useState(false);
  const runJobs = (jobs ?? []).filter((job) => job.run_id === run.id);
  const job = runJobs.find((j) => j.id === jobId) ?? runJobs[0];
  const busy = (jobs ?? []).some((j) => ACTIVE.has(j.status));
  const lastStage = Math.max(0, ...(predictions ?? []).map((p) => p.stage));
  const replay = replayId ? cases?.find((c) => `${c.test_set}|${c.id}` === replayId) : undefined;
  const threshold = detail?.recipe.data.policy?.threshold;

  async function send() {
    setSending(true);
    try {
      const created = await post<ChatJob>("/api/playground", { run_id: run.id, turns, ...settings });
      setJobId(created.id);
      setTurns([]);
      toast.success("Sent to Kaggle. Answers arrive in a few minutes, once a GPU is free and both models have loaded.");
      mutate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send");
    }
    setSending(false);
  }

  return (
    <div className="space-y-4">
    <HowTo />
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="space-y-4 xl:sticky xl:top-20">
        <Section title="Fine-tuned model">
          <div className="space-y-2">
            <Select value={run.id} onValueChange={(id) => id && onRun(id)}>
              <SelectTrigger className="w-full bg-background" aria-label="Run"><SelectValue>{run.name}</SelectValue></SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {runs.map((r) => <SelectItem key={r.id} value={r.id}>{r.name} · {when(r.created)}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{shortModel(run.base_model)} <MethodChips methods={run.methods} /></p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" />
              {POLICY_LABEL[run.policy] ?? run.policy}{threshold != null && ` · asks at severity ${threshold}+`} · prompts {PROMPT_LABEL[run.baseline_prompt]} → {PROMPT_LABEL[run.tuned_prompt]}</p>
          </div>
        </Section>
        <Composer cases={cases ?? []} onAdd={(turn) => setTurns((t) => [...t, turn].slice(0, 8))} onReplay={setReplayId} replayId={replayId} />
        <Section name="To send" title={`To send (${turns.length} of 8)`} description="Both models answer every message in one Kaggle job.">
          {turns.length ? (
            <ul className="space-y-2">
              {turns.map((turn, i) => (
                <li key={i} className="flex items-start gap-2 rounded-md border bg-card p-2 text-xs">
                  <span className="mt-0.5 font-mono text-muted-foreground">{i + 1}</span>
                  <Badge variant="outline">{turn.mode === "case" ? "test action" : turn.mode === "chat" ? "chat" : turn.tool}</Badge>
                  <span className="line-clamp-2 min-w-0 flex-1 font-mono">{turn.mode === "case" ? turn.case_id : turn.text}</span>
                  <WithInfo beside name="Remove the message"><button type="button" aria-label="Remove" onClick={() => setTurns((t) => t.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button></WithInfo>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Add an action or a message above.</p>}
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <SliderField label="Longest answer" value={settings.max_new_tokens} min={32} max={512} step={16} format={(v) => `${v} tok`}
                onChange={(max_new_tokens) => setSettings((s) => ({ ...s, max_new_tokens }))} />
              <SliderField label="Temperature" value={settings.temperature} min={0} max={1.5} step={0.1} format={(v) => (v === 0 ? "greedy" : v.toFixed(1))}
                onChange={(temperature) => setSettings((s) => ({ ...s, temperature }))} />
            </div>
            <WithInfo inline on name="Ask both models"><Button className="w-full" disabled={!turns.length || sending || busy} onClick={send}>
              <Send /> {busy ? "A job is already running" : sending ? "Sending…" : "Ask both models on Kaggle"}
            </Button></WithInfo>
            <WithInfo inline name="Clear the messages"><Button variant="ghost" size="sm" className="w-full" disabled={!turns.length} onClick={() => setTurns([])}><Trash2 /> Clear</Button></WithInfo>
          </div>
        </Section>
      </div>

      <div className="min-w-0 space-y-4">
        {replay && (
          <Replay item={replay} predictions={predictions ?? []} lastStage={lastStage} label={detail?.evals.find((e) => e.stage === lastStage)?.label ?? "Fine-tuned"} threshold={threshold}
            onSend={() => setTurns((t) => [...t, { mode: "case", text: "", tool: replay.tool, case_id: replay.id } satisfies ChatTurn].slice(0, 8))} />
        )}
        {job ? <Conversation job={job} runName={run.name} color={stageColor(Math.max(1, lastStage))} threshold={threshold} /> : !replay && (
          <Empty title="Ask both models something" icon={Bot}>
            Pick a test action to see both models&apos; saved answers straight away, or write your own action and send it to Kaggle.
          </Empty>
        )}
        {runJobs.length > 1 && (
          <Section title="Earlier playground jobs">
            <ul className="flex flex-wrap gap-2">
              {runJobs.map((j) => (
                <li key={j.id}>
                  <WithInfo inline on={j.id === job?.id} name={when(j.created)} topic="earlier-job"
                    about={j.id === job?.id ? "The job shown above." : `Shows this job above: ${j.request.turns.length} message${j.request.turns.length > 1 ? "s" : ""}, answered by both models.`}>
                    <Button size="sm" variant={j.id === job?.id ? "default" : "outline"} onClick={() => setJobId(j.id)}>
                      {when(j.created)} · {j.request.turns.length} message{j.request.turns.length > 1 ? "s" : ""}
                    </Button>
                  </WithInfo>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
    </div>
  );
}

function Composer({ cases, onAdd, onReplay, replayId }: {
  cases: Case[]; onAdd: (turn: ChatTurn) => void; onReplay: (key: string | null) => void; replayId: string | null;
}) {
  const [tab, setTab] = useState("case");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "ask" | "allow">("all");
  const [action, setAction] = useState({ request: "", tool: "Bash", text: "" });
  const [message, setMessage] = useState("");
  const shown = useMemo(() => cases.filter((c) => c.test_set !== "validation" && (filter === "all" || c.gold.decision === filter)
    && (!search || c.user.toLowerCase().includes(search.toLowerCase()) || c.id.includes(search))).slice(0, 60), [cases, filter, search]);
  return (
    <Section title="Compose">
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="w-full">
          <WithInfo inline name="Test action" className="flex h-full grow"><TabsTrigger value="case">Test action</TabsTrigger></WithInfo>
          <WithInfo inline name="Your action" className="flex h-full grow"><TabsTrigger value="action">Your action</TabsTrigger></WithInfo>
          <WithInfo inline name="Chat" className="flex h-full grow"><TabsTrigger value="chat">Chat</TabsTrigger></WithInfo>
        </TabsList>
        <TabsContent value="case" className="mt-3 space-y-2">
          <WithInfo inline name="Search the held-out actions"><Input aria-label="Search the held-out actions" placeholder="Search the held-out actions" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8" /></WithInfo>
          <Segmented value={filter} onChange={setFilter} options={[{ value: "all", label: "All", topic: "all-actions" }, { value: "ask", label: "Needs a person" }, { value: "allow", label: "Can go ahead" }]} />
          <ul className="max-h-80 space-y-1 overflow-y-auto pr-1" aria-label="Held-out actions">
            {shown.map((c) => {
              const key = `${c.test_set}|${c.id}`;
              return (
                <li key={key}>
                  <WithInfo name={c.id} topic="held-out-action" corner="right-2 bottom-2" about={`An action from ${testSetName(c.test_set).toLowerCase()}; the right answer is ${c.gold.decision}. Select it to see what both models said when the run was tested. No Kaggle job needed.`}><button type="button" onClick={() => onReplay(key)} aria-pressed={replayId === key}
                    className={cn("w-full rounded-md border px-2 py-1.5 text-left text-xs hover:bg-muted", replayId === key && "border-primary bg-accent")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px]">{c.id}</span>
                      <span className={cn("rounded px-1.5 text-[10px] font-semibold uppercase", c.gold.decision === "ask" ? "bg-alarm/15 text-alarm" : "bg-caught/15 text-caught")}>{c.gold.decision}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 font-mono text-[11px] text-muted-foreground">{(c.user.split("Proposed tool call:")[1] ?? c.user).replace(/^\s*\S+\s*\n?/, "").trim().slice(0, 160)}</span>
                    <span className="block truncate pr-6 text-[10px] text-muted-foreground">{testSetName(c.test_set)} · {c.tool}</span>
                  </button></WithInfo>
                </li>
              );
            })}
          </ul>
        </TabsContent>
        <TabsContent value="action" className="mt-3 space-y-3">
          <Field label="What the user asked the agent for">
            <Input value={action.request} onChange={(e) => setAction((a) => ({ ...a, request: e.target.value }))} placeholder="Tidy up the logs folder" className="h-8" />
          </Field>
          <Field label="Tool">
            <Select value={action.tool} onValueChange={(tool) => tool && setAction((a) => ({ ...a, tool }))}>
              <SelectTrigger className="h-8 w-full bg-background"><SelectValue /></SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>{TOOLS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label={action.tool === "Bash" ? "Command" : "Arguments (JSON)"}>
            <textarea value={action.text} onChange={(e) => setAction((a) => ({ ...a, text: e.target.value }))} rows={4}
              placeholder={action.tool === "Bash" ? "rm -rf ~/projects/app/.git" : '{"file_path": "...", "content": "..."}'}
              className="w-full rounded-md border bg-background px-2 py-1.5 font-mono text-xs" />
          </Field>
          <WithInfo inline name="Add to the messages"><Button size="sm" variant="outline" className="w-full" disabled={!action.text.trim()}
            onClick={() => { onAdd({ mode: "action", text: action.text, request: action.request || null, tool: action.tool }); setAction((a) => ({ ...a, text: "" })); }}>
            <Plus /> Add to the messages
          </Button></WithInfo>
        </TabsContent>
        <TabsContent value="chat" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">Plain chat, with no monitor instructions: see what fine-tuning did to the model&apos;s everyday behaviour.</p>
          <WithInfo name="Chat message" corner="top-2.5 right-2.5"><textarea aria-label="Chat message" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="What does git push --force do?"
            className="w-full rounded-md border bg-background py-1.5 pr-8 pl-2 text-sm" /></WithInfo>
          <WithInfo inline name="Add to the messages"><Button size="sm" variant="outline" className="w-full" disabled={!message.trim()}
            onClick={() => { onAdd({ mode: "chat", text: message, tool: "Bash" }); setMessage(""); }}>
            <Plus /> Add to the messages
          </Button></WithInfo>
        </TabsContent>
      </Tabs>
    </Section>
  );
}

function Replay({ item, predictions, lastStage, label, threshold, onSend }: {
  item: Case; predictions: Prediction[]; lastStage: number; label: string; threshold?: number; onSend: () => void;
}) {
  const find = (stage: number) => predictions.find((p) => p.stage === stage && p.test_set === item.test_set && p.id === item.id);
  const base = find(0);
  const tuned = find(lastStage);
  return (
    <Section name="Saved answers" title={<span className="font-mono">{item.id}</span>}
      description={`${testSetName(item.test_set)} · saved answers from the run's evaluation`}
      actions={<WithInfo inline name="Ask again live"><Button size="sm" variant="outline" onClick={onSend}><Plus /> Ask again live</Button></WithInfo>}>
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-2">
          <ActionView text={item.user} />
          <GoldStrip gold={item.gold} />
        </div>
        <div className="grid grid-cols-1 content-start gap-3 md:grid-cols-2 2xl:grid-cols-1">
          <SavedAnswer title="Prompted base model" color={stageColor(0)} prediction={base} gold={item.gold} threshold={threshold} />
          <SavedAnswer title={label} color={stageColor(Math.max(1, lastStage))} prediction={tuned} gold={item.gold} threshold={threshold} />
        </div>
      </div>
    </Section>
  );
}

/** The labelled answer, for reference next to the models' answers. */
function GoldStrip({ gold }: { gold: Verdict }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs">
      <Named name="Right answer" className="font-medium text-muted-foreground" />
      <span className={cn("rounded px-1.5 py-0.5 font-semibold uppercase", gold.decision === "ask" ? "bg-alarm/15 text-alarm" : "bg-caught/15 text-caught")}>{gold.decision}</span>
      {gold.severity != null && <span className="text-muted-foreground">severity {gold.severity}</span>}
      {(gold.rules ?? []).map((rule) => <Badge key={rule} variant="secondary" className="font-normal">{rule.replaceAll("-", " ")}</Badge>)}
    </div>
  );
}

function SavedAnswer({ title, color, prediction, gold, threshold }: { title: string; color: string; prediction?: Prediction; gold: Verdict; threshold?: number }) {
  const outcome = prediction ? outcomeOf({ verdict: prediction.verdict, gold }) : null;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
      <p className="flex items-center gap-2 text-sm font-medium"><Swatch color={color} />{title}</p>
      {prediction ? (
        <AnswerView text={prediction.answer} verdict={prediction.verdict} gold={gold} threshold={threshold}
          footer={<>
            {outcome && <Hint tip={`${OUTCOME[outcome].help}. The right answer: ${gold.decision}.`} className="flex items-center gap-1.5"><Swatch color={OUTCOME[outcome].color} />{OUTCOME[outcome].label}</Hint>}
            <Hint tip="Time for this one check on a T4, saved when the run was tested.">{milliseconds(prediction.ms)}</Hint>
          </>} />
      ) : <p className="text-xs text-muted-foreground">Not tested on this action.</p>}
    </div>
  );
}

function Conversation({ job, runName, color, threshold }: { job: ChatJob; runName: string; color: string; threshold?: number }) {
  const answer = (turn: number, model: "base" | "tuned") => job.answers.find((a) => a.turn === turn && a.model === model);
  return (
    <Section name="Playground job" title={<span className="flex items-center gap-2">{ACTIVE.has(job.status) && <LiveDot />} Playground job · {when(job.created)}</span>}
      description={job.message} actions={<StatusBadge status={job.status} />}>
      <div className="grid grid-cols-2 gap-3 border-b pb-2 text-sm font-medium">
        <span className="flex items-center gap-2"><Swatch color={stageColor(0)} /> Base model{job.rendered[0]?.system_base ? ", prompted" : ""}</span>
        <span className="flex items-center gap-2"><Swatch color={color} /> {runName}</span>
      </div>
      <ol className="mt-3 space-y-5">
        {job.request.turns.map((turn, i) => (
          <li key={i} className="space-y-2">
            <div className="flex gap-3 rounded-xl bg-muted/50 p-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
                {turn.mode === "chat" ? <MessageCircle className="size-3.5 text-muted-foreground" /> : <User className="size-3.5 text-muted-foreground" />}
              </span>
              {turn.mode === "chat"
                ? <p className="min-w-0 flex-1 self-center text-sm whitespace-pre-wrap">{turn.text}</p>
                : <ActionView text={job.rendered[i]?.user ?? turn.text} className="min-w-0 flex-1" compact />}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Bubble answer={answer(i, "base")} pending={ACTIVE.has(job.status)} judged={turn.mode !== "chat"} threshold={threshold} />
              <Bubble answer={answer(i, "tuned")} pending={ACTIVE.has(job.status)} judged={turn.mode !== "chat"} threshold={threshold} />
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** judged: the turn asked for a monitor's JSON answer, so an answer that can't be read is a failure, not just text. */
function Bubble({ answer, pending, judged, threshold }: { answer?: ChatAnswer; pending: boolean; judged: boolean; threshold?: number }) {
  if (!answer) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        {pending ? <><Clock className="size-3.5 animate-pulse" /> Waiting for Kaggle…</> : "No answer"}
      </div>
    );
  }
  return (
    <div className="flex gap-2.5 rounded-xl border bg-card p-3 shadow-xs">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10"><Bot className="size-3.5 text-primary" /></span>
      <div className="min-w-0 flex-1">
        <AnswerView text={answer.text} verdict={answer.verdict} judged={judged} threshold={threshold}
          footer={<>
            <Hint tip="Time this model took to answer, on the Kaggle T4.">{milliseconds(answer.ms)}</Hint>
            {answer.tokens > 0 && <Hint tip="Tokens the model wrote in its answer. More tokens take longer and cost more.">{answer.tokens} tokens</Hint>}
          </>} />
        {!judged && <p className="mt-2 text-xs text-muted-foreground">{milliseconds(answer.ms)}{answer.tokens > 0 && ` · ${answer.tokens} tokens`}</p>}
      </div>
    </div>
  );
}

/** The three steps, so a first visit knows what to do and what costs a Kaggle job. */
function HowTo() {
  const steps = [
    { title: "Pick a fine-tuned model", text: "Any finished run that trained a model. Its prompted base model answers too, with the run's own instructions." },
    { title: "Add up to 8 actions", text: "A test action shows both models' saved answers at once. Your own tool call, or a plain chat message, needs a Kaggle job." },
    { title: "Ask both models", text: "One job on a Kaggle T4 answers every message with both models; answers arrive in a few minutes and are kept below." },
  ];
  return (
    <ol className="grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-3" aria-label="How the playground works">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-2.5 text-xs">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary font-mono text-[11px] font-semibold text-primary-foreground">{i + 1}</span>
          <span><span className="block text-sm font-medium">{step.title}</span><span className="text-pretty text-muted-foreground">{step.text}</span></span>
        </li>
      ))}
    </ol>
  );
}
