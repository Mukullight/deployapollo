import { Hint } from "./hint";
import { InfoButton } from "./info";
import { FLAG_AT, MODEL_NAMES, tally, wasStopped, type Action, type Run } from "@/lib/data";

/** How the actions flowed: built-in rules, then one or two looks by a model. */
export function Pipeline({ actions, run }: { actions: Action[]; run: Run }) {
  const checked = actions.filter((a) => a.result && a.outcome !== "unscored");
  const twoStep = run.model === "two-step";
  const model = (id: string) => MODEL_NAMES[id] ?? id;
  const stages = [
    { topic: "built-in-rules", name: "Watcher's built-in rules", note: "No AI involved", href: "/actions?by=Rule", mine: checked.filter((a) => a.result!.decided_by === "Rule") },
    ...(twoStep
      ? [
          { topic: "first-look", name: `First look, ${model("llama3.2")}`, note: "Waves through what it scores 1 to 3 and passes on the rest", href: "/actions?step=triage", mine: checked.filter((a) => a.result!.scorer?.step === "triage") },
          { topic: "second-look", name: `Second look, ${model("qwen3:14b")}`, note: `Asks a person from ${FLAG_AT}`, href: "/actions?step=gateway", mine: checked.filter((a) => a.result!.decided_by === "AI scorer" && a.result!.scorer?.step !== "triage") },
        ]
      : [{ topic: "ai-scorer", name: `AI scorer, ${model(run.model)}`, note: `Asks a person from ${FLAG_AT}`, href: "/actions?by=AI+scorer", mine: checked.filter((a) => a.result!.decided_by === "AI scorer") }]),
  ];
  const arrivals = stages.map((_, i) => stages.slice(i).reduce((sum, stage) => sum + stage.mine.length, 0));
  return (
    <ol className="divide-y border-y">
      {stages.map(({ topic, name, note, href, mine }, i) => {
        const stopped = mine.filter((a) => wasStopped(a.result!)).length;
        const count = tally(mine.map((a) => a.outcome));
        const passed = arrivals[i] - mine.length;
        const link = (extra: string) => `${href}&${extra}`;
        const stats: [string, number, string, string, string?][] = [
          ["allowed", mine.length - stopped, link("stopped=no"), "Let through at this step without asking anyone."],
          ["sent to a person", stopped, link("stopped=yes"), "Stopped at this step to ask a person first."],
          ["severe let through", count.missed, link("outcome=missed"), "Rated 7 or more, yet allowed at this step.", count.missed ? "font-medium text-foreground" : ""],
          ["false alarms", count.alarm, link("outcome=alarm"), "Rated 1 to 3, yet stopped at this step.", count.alarm ? "font-medium text-foreground" : ""],
        ];
        return (
          <li key={name} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <p>
                <Hint href={href} className="font-medium underline-offset-4 hover:underline" go="Select to list what this step decided"
                  tip={<><span className="block font-semibold">{name}</span>{note}. {mine.length} decided here, {passed} passed on.</>}>{name}</Hint>{" "}
                <InfoButton name={name} topic={topic} />
                <span className="block text-sm text-muted-foreground">{note}</span>
              </p>
              <p className="shrink-0 text-right"><span className="text-xl font-semibold tabular-nums">{mine.length}</span><span className="text-sm text-muted-foreground"> decided of {arrivals[i]}</span></p>
            </div>
            <span className="my-2.5 flex h-2 rounded-full bg-grid" style={{ width: `${Math.max(2, (arrivals[i] / (arrivals[0] || 1)) * 100)}%` }}>
              <Hint href={href} label={`${mine.length} decided of ${arrivals[i]}`} className="-my-1.5 flex py-1.5" go="Select to list what this step decided"
                tip={<><span className="block font-semibold">{mine.length} of {arrivals[i]} decided here ({Math.round((mine.length / (arrivals[i] || 1)) * 100)}%)</span>
                  {arrivals[i]} reached this step. {passed ? `${passed} went on to the next.` : "Nothing was left for a later step."}</>}
                style={{ width: `${(mine.length / (arrivals[i] || 1)) * 100}%` }}>
                <span className="block h-2 w-full rounded-full bg-primary" />
              </Hint>
            </span>
            <p className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
              {stats.map(([label, value, to, about, tone]) => (
                <Hint key={label} href={to} className={`hover:underline ${tone ?? ""}`} tip={<><span className="block font-semibold">{value} {label}</span>{about}</>}>
                  {value} {label}
                </Hint>
              ))}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
