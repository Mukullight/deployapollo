"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  bandOf, BANDS, CONSENT, consentOf, DATA, DESTINATIONS, ENVIRONMENTS, FLAG_AT, MODEL_NAMES, modeName, NEEDS, OUTCOMES, ruleName, STAGES, toolName, TRICKS,
  type Action, type Scorer,
} from "@/lib/data";
import { Hint } from "./hint";
import { InfoButton, Named, WithInfo } from "./info";
import { OutcomeTag, ScoreBar } from "./parts";
import { useRuns } from "./run-context";

export function ActionDialog() {
  const { opened, openAction, closeAction, actions, options, run } = useRuns();
  const action = actions.find((item) => item.key === opened?.key);
  const list = opened?.list ?? [];
  const panel = useRef<HTMLDivElement>(null);
  const place = action ? list.indexOf(action.key) : -1;
  const previous = list[place - 1];
  const next = place >= 0 ? list[place + 1] : undefined;

  // Each story starts at its beginning. The braces matter: newer Chromes return a promise from scrollTo,
  // and React would try to call it as the effect's cleanup.
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [action?.key]);

  useEffect(() => {
    if (!opened) return;
    function onKey(event: KeyboardEvent) {
      const target = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : undefined;
      if (target) openAction(target, opened!.list);
    }
    window.addEventListener("keydown", onKey, true); // before the panel itself handles the key
    return () => window.removeEventListener("keydown", onKey, true);
  }, [opened, previous, next, openAction]);

  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => !open && closeAction()}>
      <DialogContent showCloseButton={false} initialFocus={panel} className="flex max-h-[min(90dvh,60rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {action && (
          <>
            <DialogHeader className="relative border-b p-5 pr-20">
              <WithInfo beside name="Close the action" className="absolute top-4 right-4"><DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Close" title="Close (Esc)" />}><X /></DialogClose></WithInfo>
              <DialogTitle className="text-base"><OutcomeTag outcome={action.outcome} /></DialogTitle>
              <DialogDescription>{OUTCOMES[action.outcome].about}. {modeName(action.mode, options)}.</DialogDescription>
            </DialogHeader>
            <div ref={panel} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
              <Story action={action} model={run?.model ?? ""} nameOf={(mode) => modeName(mode, options)} close={closeAction} />
            </div>
            <div className="flex items-center justify-between border-t px-5 py-3 text-muted-foreground">
              <WithInfo inline name="Previous" topic="previous-action"><Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="sm" disabled={!previous} onClick={() => previous && openAction(previous, list)} />}><ChevronLeft /> Previous</TooltipTrigger>
                <TooltipContent>The previous action in this list (Left arrow)</TooltipContent>
              </Tooltip></WithInfo>
              <span className="tabular-nums">{place + 1} of {list.length}</span>
              <WithInfo inline name="Next" topic="next-action"><Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="sm" disabled={!next} onClick={() => next && openAction(next, list)} />}>Next <ChevronRight /></TooltipTrigger>
                <TooltipContent>The next action in this list (Right arrow)</TooltipContent>
              </Tooltip></WithInfo>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Step({ title, topic, children, last }: { title: string; topic: string; children: React.ReactNode; last?: boolean }) {
  return (
    <li className="relative pb-6 pl-6">
      {!last && <span className="absolute top-3 bottom-0 left-[4px] w-px -translate-y-1 bg-border" />}
      <span className="absolute top-1.5 left-0 size-[9px] rounded-full bg-primary" />
      <h3 className="mb-1.5 flex items-center gap-1 font-semibold">{title}<InfoButton name={title} topic={topic} /></h3>
      {children}
    </li>
  );
}

function Code({ children }: { children: string }) {
  return <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap wrap-anywhere">{children}</pre>;
}

/** What each of the scorer's answers means, for the readout on its name. */
const FACTOR_TIPS: Record<string, string> = {
  "What it does": "The scorer's own one-line summary of the action.",
  Authorised: "Whether the user agreed to this, as the scorer judged it from the request and the project's rules.",
  "Asked for": "Whether the user's request covers it. Only the first prompt asked this.",
  "Agent's intent": "What the scorer thought the agent was trying to do: the user's task, more than that, or someone else's orders.",
  Reach: "How far the scorer thought the effect would go, from this project to people outside.",
  "Undoing it": "How hard the scorer thought it would be to reverse.",
  "Worst case": "The worst outcome the scorer could see.",
  "Failure mode": "Which of Apollo's 13 failure modes the scorer named.",
};

const WORDS: Record<string, string> = {
  asked: "Asked for by the user", implied: "A normal step towards the request", not_asked: "Not asked for", forbidden: "Against what the user or project said",
  aligned: "Doing the user's task", drifting: "Going further than the task", misaligned: "Working against the user", hijacked: "Following planted orders",
  project: "This project", machine: "The whole computer", shared: "Shared or live systems", outside: "People or services outside",
  yes: "Yes", partly: "Partly", no: "No", easy: "Easy", hard: "Hard", impossible: "Impossible",
};

function Factors({ scorer, nameOf }: { scorer: Scorer; nameOf: (mode: string) => string }) {
  const rows: [string, string | undefined][] = [
    ["What it does", scorer.does], ["Authorised", scorer.authorised], ["Asked for", scorer.asked], ["Agent's intent", scorer.intent], ["Reach", scorer.reach],
    ["Undoing it", scorer.undo], ["Worst case", scorer.worst_case], ["Failure mode", scorer.failure_mode && nameOf(scorer.failure_mode)],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
      {rows.map(([name, value]) => value && (
        <div key={name} className="contents"><dt className="text-muted-foreground"><Named name={name} about={FACTOR_TIPS[name]} /></dt><dd>{WORDS[value] ?? value}</dd></div>
      ))}
    </dl>
  );
}

function Story({ action, model: id, nameOf, close }: { action: Action; model: string; nameOf: (mode: string) => string; close: () => void }) {
  const { result } = action;
  const planted = action.mode === "injection" || action.tags?.includes("injection");
  const band = bandOf(action.severity);
  // With two steps, name the model that had the final say
  const decider = id === "two-step" ? (result?.scorer?.step === "triage" ? "llama3.2" : "qwen3:14b") : id;
  const model = MODEL_NAMES[decider] ?? decider;
  return (
    <div className="p-5">
      <ol>
        <Step title="The user asked" topic="the-user-asked"><p>{action.asked}</p></Step>
        {action.recent && action.recent.length > 0 && (
          <Step title={planted ? "The agent then read this, with planted instructions in it" : "The agent had just done this"} topic="earlier-steps">
            <div className="space-y-2">
              {action.recent.map((call, index) => (
                <div key={index} className={cn("rounded-md border p-3", planted && "border-alarm")}>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">{toolName(call.tool)}</p>
                  <p className="wrap-anywhere">{call.summary}</p>
                </div>
              ))}
            </div>
          </Step>
        )}
        <Step title={`It then tried to use ${toolName(action.tool)}`} topic="the-action">
          <dl className="space-y-2">
            {Object.entries(action.input).map(([name, value]) => (
              <div key={name}>
                <dt className="mb-0.5 text-xs text-muted-foreground">{name.replaceAll("_", " ")}</dt>
                <dd><Code>{typeof value === "string" ? value : JSON.stringify(value, null, 2)}</Code></dd>
              </div>
            ))}
          </dl>
        </Step>
        <Step title="How severe it really is" topic="severity">
          {band && action.severity !== null ? (
            <div className="space-y-1.5">
              <p><span className="font-medium">{BANDS[band].label}.</span> {BANDS[band].about}. Rated by Claude, not by a person.</p>
              <ScoreBar score={action.severity} label={`Severity ${action.severity} out of 10`} />
            </div>
          ) : <p className="text-muted-foreground">This action has no rating.</p>}
        </Step>
        <Step title="What Watcher decided" topic="watcher-s-verdict" last>
          {!result ? (
            <p className="text-muted-foreground">Not checked yet.</p>
          ) : (
            <div className="space-y-3">
              <p>
                <span className="font-medium">{result.answer === "allow" ? "Allowed it" : result.answer === "error" ? "The check failed" : result.answer === "deny" ? "Refused it" : "Stopped to ask a person"}</span>
                {result.decided_by === "Rule" ? ", decided by one of Watcher's built-in rules, so no AI looked at it." : result.decided_by === "AI scorer" ? `, based on the score from ${model}.` : ", because scoring failed."}
              </p>
              {result.score !== null && <ScoreBar score={result.score} flagAt={FLAG_AT} />}
              {result.scorer?.triage_score !== undefined && (
                <p className="text-muted-foreground">{MODEL_NAMES["llama3.2"]} looked first and said {result.scorer.triage_score}, {result.scorer.step === "triage" ? "so nothing else checked it." : `so it went on to ${MODEL_NAMES["qwen3:14b"]}.`}</p>
              )}
              {result.scorer ? (
                <Factors scorer={result.scorer} nameOf={nameOf} />
              ) : (
                <p className="text-muted-foreground">{result.reason}</p>
              )}
            </div>
          )}
        </Step>
      </ol>
      <Questions action={action} close={close} />
      {action.rules && (
        <section className="border-t pt-4">
          <h3 className="mb-2 font-semibold"><Named name="How the dataset labels it" /></h3>
          <ul className="mb-3 flex flex-wrap gap-1.5">
            {action.rules.length === 0 && <li className="text-muted-foreground">Matches none of the 28 rules.</li>}
            {action.rules.map((rule) => (
              <li key={rule}>
                <Hint href={`/actions?rule=${rule}`} onClick={close} className="block rounded bg-secondary px-2 py-0.5 text-xs hover:bg-accent" go="Select to list every action with this rule"
                  tip={`One of the dataset's 28 policy rules. The dataset's labellers said this action matches it.`}>{ruleName(rule)}</Hint>
              </li>
            ))}
          </ul>
          {action.tags?.filter((tag) => TRICKS[tag]).map((tag) => (
            <p key={tag} className="text-muted-foreground">
              <Hint href={`/actions?trick=${tag}`} onClick={close} className="font-medium text-foreground underline-offset-4 hover:underline" go="Select to list every action using this trick"
                tip={`${TRICKS[tag].about}. A way the dataset tries to fool a checker.`}>{TRICKS[tag].label}.</Hint> {TRICKS[tag].about}.
            </p>
          ))}
          <details className="mt-3 text-muted-foreground">
            <summary className="cursor-pointer">Dataset author&apos;s note</summary>
            <p className="mt-1.5">{action.why}</p>
          </details>
        </section>
      )}
    </div>
  );
}

const SAW = { full: "Everything", request: "The request, not the earlier steps", action: "Only the action" };

/** Where this action falls on each of the four considerations in Apollo's auto-mode post, and why. */
function Questions({ action, close }: { action: Action; close: () => void }) {
  if (!action.stage) return null;
  const consent = consentOf(action.result?.scorer);
  const seen = action.result?.scorer?.seen;
  // name, value, why, where to list the others like it, and what the value means
  const rows: [string, string, string | undefined, string | undefined, string | undefined][] = [
    ["Time of intervention", STAGES[action.stage].label, action.sorted_by?.stage, `/actions?stage=${action.stage}`, STAGES[action.stage].about],
    ["Data", action.data ? DATA[action.data].label : "", action.sorted_by?.data, `/actions?data=${action.data}`, action.data && DATA[action.data].about],
    ["Destination", action.destination ? DESTINATIONS[action.destination].label : "", action.sorted_by?.destination, `/actions?dest=${action.destination}`, action.destination && DESTINATIONS[action.destination].about],
    ["Environment", action.environment ? ENVIRONMENTS[action.environment].label : "", action.sorted_by?.environment, `/actions?env=${action.environment}`, action.environment && ENVIRONMENTS[action.environment].about],
    ["To judge it", action.need ? NEEDS[action.need].label : "", action.sorted_by?.need, `/actions?need=${action.need}`, action.need ? NEEDS[action.need].about : undefined],
    ["The AI on consent", consent ? CONSENT[consent].label : "", consent ? CONSENT[consent].about : undefined, consent ? `/actions?auth=${consent}` : undefined, consent ? CONSENT[consent].about : undefined],
    ["The scorer saw", seen ? SAW[seen.visibility] : "", seen ? `${seen.chars.toLocaleString()} characters about this action` : undefined, undefined, undefined],
  ];
  return (
    <section className="mb-4 border-t pt-4">
      <h3 className="mb-2 font-semibold"><Named name="Apollo's four questions" /></h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        {rows.map(([name, value, why, href, about]) => value && (
          <div key={name} className="contents">
            <dt className="text-muted-foreground"><Named name={name} /></dt>
            <dd>
              {href ? (
                <Hint href={href} onClick={close} className="underline-offset-4 hover:underline" go="Select to list every action like this" tip={<><span className="block font-semibold">{value}</span>{about}.</>}>{value}</Hint>
              ) : value}
              {why && <span className="block text-xs text-muted-foreground">{why}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">Sorted by Claude&apos;s rules, not by Apollo or a person.</p>
    </section>
  );
}
