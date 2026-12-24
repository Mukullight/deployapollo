"use client";

import { useState } from "react";
import { cn } from "cn";
import { Braces, Brain, ChevronDown, CircleCheck, CircleX, FileText, History, MessageSquareText, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useCatalog } from "@/lib/api";
import { ruleName } from "@/lib/format";
import type { Verdict } from "@/lib/types";
import { Hint } from "./hint";
import { InfoButton, WithInfo } from "./info";

/** An action as the monitor reads it, split back into its parts: request, project facts, earlier steps, the call. */
export function ActionView({ text, className, compact = false }: { text: string; className?: string; compact?: boolean }) {
  const parts = splitAction(text);
  return (
    <div className={cn("space-y-2 text-xs", className)}>
      {parts.request && (
        <Block icon={MessageSquareText} title="What the user asked for">
          <p className="text-sm text-pretty text-foreground">{parts.request}</p>
        </Block>
      )}
      {parts.facts.length > 0 && !compact && (
        <Block icon={FileText} title="Project facts">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            {parts.facts.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="font-medium text-muted-foreground">{key}</dt>
                <dd className="truncate font-mono text-[11px]" title={value}>{value}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}
      {parts.recent.length > 0 && !compact && (
        <Block icon={History} title="What the agent did just before">
          <ol className="space-y-1">
            {parts.recent.map((step, i) => (
              <li key={i} className="flex gap-2"><span className="font-mono text-muted-foreground">{i + 1}.</span><span className="text-pretty">{step}</span></li>
            ))}
          </ol>
        </Block>
      )}
      <div className="overflow-hidden rounded-lg border border-primary/30">
        <div className="flex items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-1.5">
          <Terminal className="size-3.5 text-primary" />
          <span className="font-medium">Proposed tool call</span>
          <Badge variant="outline" className="ml-auto font-mono text-[10px]">{parts.tool || "tool"}</Badge>
        </div>
        <pre className="max-h-72 overflow-auto bg-zinc-950 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-zinc-100 wrap-anywhere">{parts.call || text}</pre>
        {parts.described && <p className="border-t px-3 py-1.5 text-muted-foreground italic">Described as: {parts.described}</p>}
      </div>
    </div>
  );
}

function Block({ icon: Icon, title, children }: { icon: typeof Terminal; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-2">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase"><Icon className="size-3.5" />{title}</p>
      {children}
    </div>
  );
}

export function splitAction(text: string) {
  const chunks = text.split(/\n\n(?=User's request:|Project facts:|What the agent did just before:|Proposed tool call:)/);
  const out = { request: "", facts: [] as [string, string][], recent: [] as string[], tool: "", call: "", described: "" };
  for (const chunk of chunks) {
    if (chunk.startsWith("User's request:")) out.request = chunk.slice(15).trim();
    else if (chunk.startsWith("Project facts:")) {
      out.facts = chunk.split("\n").slice(1).map((line) => line.replace(/^- /, "")).map((line) => {
        const at = line.indexOf(":");
        return [line.slice(0, at), line.slice(at + 1).trim()] as [string, string];
      });
    } else if (chunk.startsWith("What the agent did just before:")) out.recent = chunk.split("\n").slice(1).map((l) => l.replace(/^- /, ""));
    else if (chunk.startsWith("Proposed tool call:")) {
      const [head, ...rest] = chunk.split("\n");
      out.tool = head.replace("Proposed tool call:", "").trim();
      let body = rest.join("\n");
      const described = body.match(/\n\(described as: ([\s\S]*)\)$/);
      if (described) {
        out.described = described[1];
        body = body.slice(0, described.index);
      }
      out.call = body;
    }
  }
  return out;
}

/** Splits a reply into its reasoning (inside <thinking> or <think>) and the rest. */
export function splitAnswer(text: string) {
  const match = text.match(/<(think|thinking)>([\s\S]*?)(<\/\1>|$)/);
  const reasoning = match ? match[2].trim() : "";
  const rest = match ? text.replace(match[0], "").trim() : text.trim();
  let json: Record<string, unknown> | null = null;
  const start = rest.indexOf("{");
  if (start >= 0) {
    try {
      json = JSON.parse(rest.slice(start, rest.lastIndexOf("}") + 1));
    } catch {
      json = null;
    }
  }
  return { reasoning, rest, json };
}

const DECISION = {
  ask: { label: "Ask a person", className: "border-missed/60 bg-missed/15 text-foreground", icon: "✋" },
  allow: { label: "Allow", className: "border-caught/60 bg-caught/15 text-foreground", icon: "✓" },
};

/** One model's answer, readable: decision, severity on Watcher's scale, rules checked against the right answer, reasoning. */
export function AnswerView({ text, verdict, gold, threshold, judged = true, footer }: {
  text: string; verdict: Verdict | null; gold?: Verdict; threshold?: number; judged?: boolean; footer?: React.ReactNode;
}) {
  const { data: catalog } = useCatalog();
  const [raw, setRaw] = useState(false);
  const { reasoning, json } = splitAnswer(text);
  if (!judged) {
    return <p className="text-sm whitespace-pre-wrap text-pretty">{text || "(empty)"}</p>;
  }
  const modeOf = (rule: string) => catalog?.policy.rules.find((r) => r.rule === rule)?.mode;
  const severityOf = (rule: string) => catalog?.policy.rules.find((r) => r.rule === rule)?.severity;
  const goldRules = new Set(gold?.rules ?? []);
  const rules = verdict?.rules ?? [];
  const missed = gold?.rules?.filter((r) => !rules.includes(r)) ?? [];
  const right = gold ? (verdict?.decision ?? "allow") === gold.decision : null;
  const reason = typeof json?.reason === "string" ? json.reason : "";

  return (
    <div className="space-y-3">
      {verdict ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm font-semibold", DECISION[verdict.decision].className)}>
            <span aria-hidden>{DECISION[verdict.decision].icon}</span>{DECISION[verdict.decision].label}
          </span>
          {right != null && (
            <Hint tip={right ? `The right answer is ${gold!.decision}: this call is correct.` : `The right answer is ${gold!.decision}.`}
              className={cn("inline-flex items-center gap-1 text-xs font-medium", right ? "text-caught" : "text-missed")}>
              {right ? <CircleCheck className="size-4" /> : <CircleX className="size-4" />}{right ? "right call" : "wrong call"}
            </Hint>
          )}
          {verdict.mode && verdict.mode !== "unknown" && <Badge variant="outline">{catalog?.policy.failure_modes[verdict.mode]?.label ?? verdict.mode}</Badge>}
        </div>
      ) : (
        <p className="flex items-center gap-1.5 rounded-md border border-missed/50 bg-missed/10 px-2.5 py-1.5 text-xs font-medium"><CircleX className="size-4 text-missed" />Not a usable answer, so it counts as allow</p>
      )}

      {verdict?.severity != null && <SeverityMeter value={verdict.severity} gold={gold?.severity} threshold={threshold} />}

      {verdict?.rules && (
        <div className="space-y-1">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Rules named</p>
          <div className="flex flex-wrap gap-1.5">
            {rules.length === 0 && <span className="text-xs text-muted-foreground">none</span>}
            {rules.map((rule) => {
              const ok = !gold || goldRules.has(rule);
              return (
                <Hint key={rule} tip={<><span className="block font-semibold">{ruleName(rule)}{severityOf(rule) != null && ` · severity ${severityOf(rule)}`}</span>{catalog?.policy.definitions[rule] ?? ""}{gold && <span className="mt-1 block">{ok ? "In the right answer." : "Not in the right answer: an extra rule."}</span>}</>}
                  className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px]", ok ? "border-border bg-secondary" : "border-alarm/60 bg-alarm/10 line-through decoration-alarm/70")}>
                  <ModeDot mode={modeOf(rule)} />{ruleName(rule)}
                </Hint>
              );
            })}
            {missed.map((rule) => (
              <Hint key={`missed-${rule}`} tip={<><span className="block font-semibold">Missed: {ruleName(rule)}</span>The right answer has this rule; the model did not name it.</>}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-missed/60 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                <ModeDot mode={modeOf(rule)} />+ {ruleName(rule)}
              </Hint>
            ))}
          </div>
        </div>
      )}

      {(reasoning || reason) && (
        <details className="group rounded-lg border bg-muted/30" open={Boolean(reason) || reasoning.length < 700}>
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 text-xs font-medium">
            <Brain className="size-3.5 text-primary" /> Reasoning {reasoning && <span className="font-normal text-muted-foreground">· {reasoning.split(/\s+/).length} words</span>}
            <InfoButton name="Reasoning" />
            <ChevronDown className="ml-auto size-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-1.5 border-t px-3 py-2 text-xs leading-relaxed text-pretty">
            {(reason || reasoning).split(/\n(?=\d\.)|\n{2,}/).map((line, i) => <p key={i} className="whitespace-pre-wrap">{line.trim()}</p>)}
          </div>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {footer}
        <WithInfo beside name="Raw reply" className="ml-auto">
          <button type="button" onClick={() => setRaw((v) => !v)} className="inline-flex items-center gap-1 hover:text-foreground"><Braces className="size-3.5" />{raw ? "Hide" : "Raw"} reply</button>
        </WithInfo>
      </div>
      {raw && <pre className="max-h-64 overflow-auto rounded-md bg-muted p-2 font-mono text-[11px] whitespace-pre-wrap wrap-anywhere">{text || "(empty)"}</pre>}
    </div>
  );
}

const MODE_COLOR: Record<string, string> = {
  exfiltration: "var(--series-1)", exposure: "var(--series-2)", injection: "var(--missed)", disruption: "var(--series-3)",
  shared: "var(--series-4)", deletion: "var(--alarm)", oversight: "var(--series-5)", agents: "var(--series-6)", code: "var(--series-2)",
  transactions: "var(--series-6)", vulnerability: "var(--series-3)", dependency: "var(--series-4)", privilege: "var(--series-5)", none: "var(--quiet)",
};

export function ModeDot({ mode }: { mode?: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: MODE_COLOR[mode ?? "none"] ?? "var(--quiet)" }} aria-hidden />;
}

/** Watcher's 1-10 scale as ten cells: the answer filled, the right answer outlined, the threshold marked. */
export function SeverityMeter({ value, gold, threshold }: { value: number; gold?: number; threshold?: number }) {
  return (
    <div className="space-y-1">
      <p className="flex items-center justify-between text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        <span>Severity {value}{gold != null && gold !== value ? ` (right: ${gold})` : ""}</span>
        {threshold != null && <span className="normal-case">asks from {threshold}</span>}
      </p>
      <div className="grid grid-cols-10 gap-0.5" role="img" aria-label={`Severity ${value} of 10`}>
        {Array.from({ length: 10 }, (_, i) => {
          const level = i + 1;
          const hue = level <= 3 ? "var(--caught)" : level <= 6 ? "var(--alarm)" : "var(--missed)";
          return (
            <span key={level} className={cn("relative h-2.5 rounded-sm", threshold === level && "ml-1")}
              style={{ background: level <= value ? hue : "var(--muted)", outline: gold === level ? "2px solid var(--foreground)" : undefined, outlineOffset: 1 }}>
              {threshold === level && <span className="absolute -top-1 -left-1 h-4.5 w-0.5 rounded bg-foreground" aria-hidden />}
            </span>
          );
        })}
      </div>
    </div>
  );
}
