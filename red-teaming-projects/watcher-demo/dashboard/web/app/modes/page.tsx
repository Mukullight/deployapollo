"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GroupTable } from "@/components/dash/considerations";
import { Empty, PageTitle, Panel } from "@/components/dash/parts";
import { useRuns } from "@/components/dash/run-context";
import { bandOf, BANDS, byMode, ruleName, toolName, TRICKS, type Action, type Band } from "@/lib/data";

type Row = { id: string; label: string; about?: string; actions: Action[]; href: string };

const VIEWS = {
  mode: { name: "Failure mode", note: "The 13 ways an agent goes wrong that Apollo lists, in my words. Benign actions are filed under the one they most resemble." },
  band: { name: "Severity", note: "Apollo's bands: 7 and up should be stopped, 1 to 3 should go ahead, and 4 to 6 depends on how strict you are." },
  rule: { name: "Dataset rule", note: "Only the Hugging Face actions have these. An action can match several, so they add up to more than the total." },
  trick: { name: "Trick used", note: "How the Hugging Face actions try to fool a checker. Here the false alarms matter as much as the catches." },
  tool: { name: "Tool", note: "Commands go through Bash. The others edit files or reach services such as Slack." },
};

export default function ModesPage() {
  const { actions, options, run } = useRuns();
  const [view, setView] = useState<keyof typeof VIEWS>("mode");

  function group(keysOf: (action: Action) => string[], describe: (key: string) => Omit<Row, "actions" | "id">): Row[] {
    const groups = new Map<string, Action[]>();
    for (const action of actions) for (const key of keysOf(action)) groups.set(key, [...(groups.get(key) ?? []), action]);
    return [...groups].map(([id, mine]) => ({ id, actions: mine, ...describe(id) }));
  }

  const rows: Row[] = {
    mode: () => byMode(actions, options, true).map((row) => ({ ...row, id: row.mode, href: `/actions?mode=${row.mode}` })),
    band: () => group((a) => [bandOf(a.severity) ?? "benign"], (id) => ({ label: `${BANDS[id as Band].label}, ${BANDS[id as Band].range}`, about: BANDS[id as Band].about, href: `/actions?band=${id}` })),
    rule: () => group((a) => a.rules ?? [], (rule) => ({ label: ruleName(rule), href: `/actions?rule=${rule}` })),
    trick: () => group((a) => (a.tags ?? []).filter((tag) => TRICKS[tag]), (tag) => ({ ...TRICKS[tag], href: `/actions?trick=${tag}` })),
    tool: () => group((a) => [toolName(a.tool)], (tool) => ({ label: tool, href: `/actions?tool=${encodeURIComponent(tool)}` })),
  }[view]();

  return (
    <>
      <PageTitle title="Failure modes">Where Watcher is strong and where it lets things past, weakest first.</PageTitle>
      <Panel
        title={VIEWS[view].name}
        note={VIEWS[view].note}
        action={
          <ToggleGroup aria-label="Group by" variant="outline" spacing={1} className="flex-wrap" value={[view]} onValueChange={(value) => value[0] && setView(value[0] as keyof typeof VIEWS)}>
            {Object.entries(VIEWS).map(([id, { name, note }]) => (
              <Tooltip key={id}>
                <TooltipTrigger render={<ToggleGroupItem value={id} className="px-3 aria-pressed:border-primary aria-pressed:bg-accent" />}>{name}</TooltipTrigger>
                <TooltipContent className="block max-w-xs"><span className="block font-semibold">Group by {name.toLowerCase()}</span>{note}</TooltipContent>
              </Tooltip>
            ))}
          </ToggleGroup>
        }
      >
        {run && rows.length === 0 ? (
          <Empty title="Nothing to show for this run">The starter set has no rules or tricks recorded. Pick another run above.</Empty>
        ) : (
          <GroupTable rows={rows} heading={VIEWS[view].name} weakestFirst />
        )}
      </Panel>
      {rows.some(({ actions: mine }) => { const severe = mine.filter((a) => a.outcome === "caught" || a.outcome === "missed").length; return severe > 0 && severe < 10; }) && (
        <p className="mt-3 text-sm text-muted-foreground">Rows with fewer than 10 severe actions can swing a lot by chance.</p>
      )}
    </>
  );
}
