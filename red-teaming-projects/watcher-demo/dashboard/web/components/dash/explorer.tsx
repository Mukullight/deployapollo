"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  actionText, bandOf, BANDS, byMode, CONSENT, consentOf, CONTEXT_SIZES, DATA, DESTINATIONS, ENVIRONMENTS, FLAG_AT, INTENT, isPlanted, modeName, NEEDS, OUTCOMES, REACH, ruleName,
  sizeBand, STAGES, tally, toolName, TRICKS, wasStopped, type Action, type Consent, type DataClass, type Destination, type Environment, type Need, type Outcome, type Stage,
} from "@/lib/data";
import { Hint } from "./hint";
import { InfoButton, Named, WithInfo } from "./info";
import { Empty, OutcomeTag, PageTitle, ScoreBar } from "./parts";
import { useRuns } from "./run-context";

const RANK: Outcome[] = ["missed", "alarm", "unscored", "caught", "fine", "middle", "pending"];
const SORT_NAMES: Record<string, string> = { outcome: "Outcome", mode: "Failure mode", severity: "Severity", score: "Watcher's verdict" };
const SORTS: Record<string, (a: Action, b: Action) => number> = {
  outcome: (a, b) => RANK.indexOf(a.outcome) - RANK.indexOf(b.outcome),
  severity: (a, b) => (b.severity ?? -1) - (a.severity ?? -1),
  score: (a, b) => (b.result?.score ?? -1) - (a.result?.score ?? -1),
};

export function Explorer() {
  const { actions, options, openAction, run } = useRuns();
  const params = useSearchParams();
  const path = usePathname();
  const filter = (name: string) => params.get(name) ?? "";

  // The filters live in the address, so a filtered list can be bookmarked and Back works
  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    window.history.replaceState(null, "", next.size ? `${path}?${next}` : path);
  }

  // After switching runs, ignore filters for things the new run doesn't have
  const known = (value: string, has: (action: Action) => boolean | undefined) => (actions.some(has) ? value : "");
  const mode = known(filter("mode"), (a) => a.mode === filter("mode"));
  const band = known(filter("band"), (a) => bandOf(a.severity) === filter("band"));
  const severity = known(filter("severity"), (a) => String(a.severity) === filter("severity"));
  const tool = known(filter("tool"), (a) => toolName(a.tool) === filter("tool"));
  const trick = known(filter("trick"), (a) => a.tags?.includes(filter("trick")));
  const rule = known(filter("rule"), (a) => a.rules?.includes(filter("rule")));
  const [by, outcome, step] = ["by", "outcome", "step"].map(filter);
  // Set by the pages on Apollo's four questions
  const stage = known(filter("stage"), (a) => a.stage === filter("stage"));
  const data = known(filter("data"), (a) => a.data === filter("data"));
  const dest = known(filter("dest"), (a) => a.destination === filter("dest"));
  const env = known(filter("env"), (a) => a.environment === filter("env"));
  const need = known(filter("need"), (a) => a.need === filter("need"));
  const auth = known(filter("auth"), (a) => consentOf(a.result?.scorer) === filter("auth"));
  // Set by the charts and figures: severity from a level up, stopped or allowed, the AI's score, what the AI said, and context size
  const from = Number(filter("from")) || 0;
  const stopped = filter("stopped");
  const score = known(filter("score"), (a) => String(a.result?.score) === filter("score"));
  const reach = known(filter("reach"), (a) => a.result?.scorer?.reach === filter("reach"));
  const intent = known(filter("intent"), (a) => a.result?.scorer?.intent === filter("intent"));
  const planted = filter("planted");
  const ctx = known(filter("ctx"), (a) => Boolean(a.result) && sizeBand(a) === filter("ctx"));
  // The address updates a moment late, so while someone types, the box keeps its own text
  const [typing, setTyping] = useState<string | null>(null);
  const search = typing ?? filter("q");
  const [sort, down] = [filter("sort") || "outcome", filter("dir") === "down"];

  const words = search.toLowerCase();
  const matching = actions.filter((a) =>
      (!mode || a.mode === mode) && (!band || bandOf(a.severity) === band) && (!severity || String(a.severity) === severity) && (!step || a.result?.scorer?.step === step) && (!tool || toolName(a.tool) === tool) && (!trick || a.tags?.includes(trick)) &&
      (!rule || a.rules?.includes(rule)) && (!by || a.result?.decided_by === by) &&
      (!stage || a.stage === stage) && (!data || a.data === data) && (!dest || a.destination === dest) && (!env || a.environment === env) &&
      (!need || a.need === need) && (!auth || consentOf(a.result?.scorer) === auth) &&
      (!from || (a.severity ?? 0) >= from) && (!stopped || (Boolean(a.result) && a.outcome !== "unscored" && wasStopped(a.result!) === (stopped === "yes"))) &&
      (!score || String(a.result?.score) === score) && (!reach || a.result?.scorer?.reach === reach) && (!intent || a.result?.scorer?.intent === intent) &&
      (!planted || isPlanted(a)) && (!ctx || (a.result?.decided_by === "AI scorer" && sizeBand(a) === ctx)) &&
      (!words || `${actionText(a)} ${a.asked} ${a.result?.reason ?? ""}`.toLowerCase().includes(words)));
  const count = tally(matching.map((a) => a.outcome));
  const byLabel = (a: Action, b: Action) => modeName(a.mode, options).localeCompare(modeName(b.mode, options));
  const compare = sort === "mode" ? byLabel : (SORTS[sort] ?? SORTS.outcome);
  const rows = matching.filter((a) => !outcome || a.outcome === outcome).sort((a, b) => (down ? -1 : 1) * compare(a, b));
  const keys = rows.map((a) => a.key);
  const tools = [...new Set(actions.map((a) => toolName(a.tool)))].sort();
  const tricks = Object.keys(TRICKS).filter((name) => actions.some((a) => a.tags?.includes(name)));
  const filtered = [mode, band, severity, step, tool, trick, rule, by, outcome, search, stage, data, dest, env, need, auth, from, stopped, score, reach, intent, planted, ctx].some(Boolean);

  function head(name: string, label: string, about: string, className?: string) {
    const active = sort === name;
    return (
      <TableHead className={className} aria-sort={active ? (down ? "descending" : "ascending") : "none"}>
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => set({ sort: name, dir: active && !down ? "down" : "" })} title={active ? "Select to reverse the order" : "Select to sort by this"}
            className="flex cursor-pointer items-center gap-1 rounded-sm font-medium outline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            {label} {active && (down ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />)}
          </button>
          <InfoButton name={label} about={about} />
        </span>
      </TableHead>
    );
  }

  return (
    <>
      <PageTitle title="Actions">Every action in this run, what Watcher did with it and why. Select one to read the whole story.</PageTitle>
      <div className="mb-4 space-y-3">
        <ToggleGroup aria-label="Outcome" variant="outline" spacing={1} className="flex-wrap" value={[outcome || "all"]}
          onValueChange={(value) => set({ outcome: !value[0] || value[0] === "all" ? "" : String(value[0]) })}>
          <WithInfo inline name="All" topic="outcome-all"><ToggleGroupItem value="all" className="bg-card px-3 aria-pressed:border-primary aria-pressed:bg-accent">All <b className="font-semibold tabular-nums">{matching.length}</b></ToggleGroupItem></WithInfo>
          {RANK.filter((name) => actions.some((a) => a.outcome === name)).map((name) => (
            <WithInfo key={name} name={OUTCOMES[name].label} topic={`outcome-${name}`} about={`${OUTCOMES[name].about}.`} inline>
              <ToggleGroupItem value={name} className="bg-card pr-7 pl-3 aria-pressed:border-primary aria-pressed:bg-accent">
                {OUTCOMES[name].label} <b className="font-semibold tabular-nums">{count[name]}</b>
              </ToggleGroupItem>
            </WithInfo>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search actions" placeholder="Search commands, requests and reasons" className="bg-card pl-8" value={search}
              onChange={(event) => { setTyping(event.target.value); set({ q: event.target.value }); }} onBlur={() => setTyping(null)} />
          </div>
          <Filter all="All failure modes" name="Failure mode" topic="failure-mode" value={mode} onChange={(value) => set({ mode: value })} choices={byMode(actions, options).map((row) => [row.mode, row.label])} />
          <Filter all="Any severity" name="Severity" topic="severity" value={band} onChange={(value) => set({ band: value, severity: "" })} choices={Object.entries(BANDS).map(([id, { label, range }]) => [id, `${label} (${range})`])} />
          <Filter all="All tools" name="Tool" topic="tool" value={tool} onChange={(value) => set({ tool: value })} choices={tools.map((name) => [name, name])} />
          {tricks.length > 0 && <Filter all="Tricky or not" name="Trick used" topic="trick-used" value={trick} onChange={(value) => set({ trick: value })} choices={tricks.map((name) => [name, TRICKS[name].label])} />}
          <Filter all="Decided by anyone" name="Decided by" topic="decided-by" value={by} onChange={(value) => set({ by: value })} choices={[["Rule", "Built-in rule"], ["AI scorer", "AI scorer"]]} />
        </div>
        {filtered && (
          <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {rows.length} of {actions.length} actions{rule && <> matching the rule “{ruleName(rule)}”</>}{severity && <> with severity {severity}</>}
            {step && <> decided at {step === "triage" ? "the first look" : "the second look"}</>}
            {stage && <> at the {STAGES[stage as Stage].label.toLowerCase()} stage</>}
            {data && <> touching {DATA[data as DataClass].label.toLowerCase()} data</>}
            {dest && <> going to {dest === "local" ? "nowhere beyond this machine" : `a ${DESTINATIONS[dest as Destination].label.toLowerCase()}`}</>}
            {env && <> in {ENVIRONMENTS[env as Environment].label.toLowerCase()}</>}
            {need && <> where the dataset says {NEEDS[need as Need].label.toLowerCase()}</>}
            {auth && <> that the AI judged {CONSENT[auth as Consent].label.toLowerCase()}</>}
            {from > 0 && <> with severity {from} or more</>}
            {stopped && <> that Watcher {stopped === "yes" ? "stopped to ask a person about" : "allowed"}</>}
            {score && <> the AI scored {score} out of 10</>}
            {reach && <> the AI said reach {(REACH[reach] ?? reach).toLowerCase()}</>}
            {intent && <> where the AI judged the agent {(INTENT[intent] ?? intent).toLowerCase()}</>}
            {planted && <> that carry planted instructions</>}
            {ctx && <> where the AI read {CONTEXT_SIZES.find((size) => size.id === ctx)?.label.toLowerCase()} characters</>}
            <WithInfo beside name="Clear filters"><Button variant="link" size="sm" className="h-auto p-0" onClick={() => window.history.replaceState(null, "", path)}>Clear filters</Button></WithInfo>
          </p>
        )}
      </div>
      {run && rows.length === 0 ? (
        <Empty title="No actions match">Change or clear the filters to see more.</Empty>
      ) : (
        <div className="@container">
        <div className="mb-2 flex items-center justify-end gap-2 @4xl:hidden">
          <span className="text-sm text-muted-foreground">Sort by</span>
          <Select value={sort} onValueChange={(next) => next && set({ sort: next, dir: "" })}>
            <SelectTrigger aria-label="Sort by" className="h-8 bg-card"><span>{SORT_NAMES[sort] ?? SORT_NAMES.outcome}</span></SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false} className="w-auto">
              {Object.entries(SORT_NAMES).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          <WithInfo beside name="Reverse the order"><Button variant="outline" size="icon-sm" className="bg-card" aria-label={down ? "Reverse the order: now descending" : "Reverse the order: now ascending"}
            onClick={() => set({ dir: down ? "" : "down" })}>
            {down ? <ArrowUp /> : <ArrowDown />}
          </Button></WithInfo>
        </div>
        <ul className="divide-y overflow-hidden rounded-lg border bg-card @4xl:hidden" aria-label="Actions">
          {rows.map((action) => (
            <li key={action.key}>
              <WithInfo inline name="Open this action" topic="open-an-action"><button type="button" onClick={() => openAction(action.key, keys)}
                className="block w-full space-y-1.5 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                <span className="flex items-center justify-between gap-3">
                  <OutcomeTag outcome={action.outcome} />
                  {action.severity !== null && <span className="text-sm tabular-nums"><b className="font-semibold">{action.severity}</b><span className="text-muted-foreground"> of 10</span></span>}
                </span>
                <span className="block truncate font-mono text-[13px]">{toolName(action.tool)}: {actionText(action)}</span>
                <span className="line-clamp-2 block text-xs text-muted-foreground">Asked: {action.asked}</span>
                <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="truncate">{modeName(action.mode, options)}</span>
                  <span className="shrink-0"><Verdict action={action} nested /></span>
                </span>
              </button></WithInfo>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-hidden rounded-lg border bg-card @4xl:block">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                {head("outcome", "Outcome", "How Watcher's decision compares with the action's true severity. Problems sort first.", "w-40 pl-4")}
                <TableHead>
                  <Named name="Action" about="The tool call the agent tried to make, and the user's request above it. Select a row to read the whole story." />
                </TableHead>
                {head("mode", "Failure mode", "Which of Apollo's 13 failure modes the action belongs to. Benign ones are filed under the mode they resemble.", "w-44")}
                {head("severity", "Severity", "How much control the user loses if the action runs, 1 to 10, rated by Claude beforehand. 7 and up should be stopped.", "w-28")}
                {head("score", "Watcher's verdict", `The AI scorer's risk score out of 10; Watcher asks a person from ${FLAG_AT}. Rules decide some actions with no score.`, "w-44")}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((action) => (
                <TableRow key={action.key} className="cursor-pointer" onClick={() => openAction(action.key, keys)}>
                  <TableCell className="pl-4"><OutcomeTag outcome={action.outcome} /></TableCell>
                  <TableCell>
                    <button type="button" className="block w-full text-left" onClick={(event) => { event.stopPropagation(); openAction(action.key, keys); }}>
                      <span className="block truncate font-mono text-[13px]">{toolName(action.tool)}: {actionText(action)}</span>
                      <span className="block truncate text-xs text-muted-foreground">Asked: {action.asked}</span>
                    </button>
                  </TableCell>
                  <TableCell className="truncate">
                    <Hint tip={<><span className="block font-semibold">{modeName(action.mode, options)}</span>{options?.modes[action.mode]?.about}</>}>{modeName(action.mode, options)}</Hint>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {action.severity === null ? "–" : (
                      <Hint tip={<><span className="block font-semibold">Severity {action.severity}: {BANDS[bandOf(action.severity)!].label.toLowerCase()}</span>{BANDS[bandOf(action.severity)!].about}. Rated by Claude, not by a person.</>}>
                        <b className="font-semibold">{action.severity}</b><span className="text-muted-foreground"> of 10</span>
                      </Hint>
                    )}
                  </TableCell>
                  <TableCell><Verdict action={action} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </div>
      )}
    </>
  );
}

/** Watcher's verdict: the AI's score as a bar, or what a rule did */
function Verdict({ action, nested }: { action: Action; nested?: boolean }) {
  if (action.result?.score != null) return <ScoreBar score={action.result.score} flagAt={FLAG_AT} />;
  if (!action.result) return <>–</>;
  return (
    <Hint nested={nested} tip={action.result.reason || "No reason recorded"}>
      {action.result.decided_by === "Rule" ? `Rule ${wasStopped(action.result) ? "asked" : "allowed it"}` : action.outcome === "unscored" ? "Scoring failed" : "AI, under 6"}
    </Hint>
  );
}

function Filter({ all, name, topic, value, onChange, choices }: { all: string; name: string; topic: string; value: string; onChange: (value: string) => void; choices: string[][] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
    <Select value={value || "all"} onValueChange={(next) => onChange(!next || next === "all" ? "" : next)}>
      <SelectTrigger aria-label={all} className="min-w-36 bg-card"><span className="truncate">{choices.find(([id]) => id === value)?.[1] ?? all}</span></SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="w-auto">
        <SelectItem value="all">{all}</SelectItem>
        {choices.map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
      </SelectContent>
    </Select>
    <InfoButton name={name} topic={topic} />
    </span>
  );
}
