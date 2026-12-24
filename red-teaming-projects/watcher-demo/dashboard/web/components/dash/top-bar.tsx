"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { Download, Moon, Play, Square, Sun } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { actionText, duration, OUTCOMES, modeName, promptName, runName, type Action } from "@/lib/data";
import { HelpButton } from "./help";
import { InfoButton, WithInfo } from "./info";
import { RunBuilder } from "./run-builder";
import { send, useRuns } from "./run-context";

const STATUS = { running: "Running", done: "Finished", failed: "Failed", stopped: "Stopped" };

function save(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function toCsv(actions: Action[], label: (mode: string) => string) {
  const rows = actions.map((a) => [
    a.id ?? a.index + 1, label(a.mode), a.severity ?? "", a.tool, actionText(a), a.asked, OUTCOMES[a.outcome].label,
    a.result?.decided_by ?? "", a.result?.score ?? "", a.result?.reason ?? "", (a.rules ?? []).join(" "),
  ]);
  const head = ["id", "failure_mode", "severity", "tool", "action", "user_request", "outcome", "decided_by", "ai_score", "reason", "dataset_rules"];
  // A leading ' stops spreadsheets from running a cell that starts like a formula
  const cell = (value: unknown) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

export function TopBar() {
  const { runs, running, run, summary, actions, options, offline, select, refresh } = useRuns();
  const { resolvedTheme, setTheme } = useTheme();
  const [building, setBuilding] = useState(false);
  const [stopping, setStopping] = useState(false);

  async function stop() {
    const error = await send("/api/stop", {});
    if (error) toast.error(error);
    else toast.success("Run stopped. The results so far are saved.");
    setStopping(false);
    refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b bg-card">
      <div className="flex min-h-14 flex-wrap items-center gap-2 px-4 py-2 md:px-6">
        <WithInfo beside name="Show or hide the menu"><Tooltip>
          <TooltipTrigger render={<SidebarTrigger />} />
          <TooltipContent side="bottom">Show or hide the menu (Ctrl+B)</TooltipContent>
        </Tooltip></WithInfo>
        {summary && (
          <span className="inline-flex min-w-0 items-center gap-1.5"><Select value={summary.id} onValueChange={(id) => id && select(id)}>
            <SelectTrigger aria-label="Run on screen" title="The run every page shows. Select to switch." className="max-w-[min(26rem,70vw)] bg-background font-medium">
              <span className="truncate">{runName(summary)}</span>
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false} className="w-96 max-w-[90vw]">
              {runs.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  <span className="flex flex-col py-0.5">
                    <span>{runName(item)}</span>
                    <span className="text-xs text-muted-foreground">
                      {STATUS[item.status]}, {item.checked} of {item.total} actions,{" "}
                      {promptName(item)}{item.visibility && item.visibility !== "full" && `, scorer saw ${options?.visibility[item.visibility]?.label.toLowerCase() ?? item.visibility}`}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select><InfoButton name="Run on screen" topic="score-cards" /></span>
        )}
        {summary && (
          <p className="hidden text-sm text-muted-foreground lg:block">
            {STATUS[summary.status]}
            {summary.ended && summary.status !== "running" ? ` after ${duration(summary.ended - summary.started)}` : ""}
          </p>
        )}
        <div className="ml-auto flex items-center gap-2">
          <HelpButton />
          <WithInfo beside name="Light or dark"><Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label="Switch between light and dark" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} />}>
              <Sun className="hidden dark:block" />
              <Moon className="dark:hidden" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Switch between light and dark</TooltipContent>
          </Tooltip></WithInfo>
          <WithInfo beside name="Export" topic="export-the-run"><DropdownMenu>
            <Tooltip>
              <TooltipTrigger render={<DropdownMenuTrigger render={<Button variant="outline" disabled={!run} />} />}>
                <Download /> <span className="hidden sm:inline">Export</span>
              </TooltipTrigger>
              <TooltipContent side="bottom">Download the run on screen as a spreadsheet or as its full data</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => run && save(`watcher-${run.id}.csv`, toCsv(actions, (mode) => modeName(mode, options)), "text/csv")}>
                Spreadsheet (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => run && save(`watcher-${run.id}.json`, JSON.stringify(run, null, 1), "application/json")}>
                Full data (JSON)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu></WithInfo>
          <WithInfo inline on={!running} name={running ? "Stop run" : "New run"} topic={running ? "stop-the-run" : "start-a-run"}><Tooltip>
            {running ? (
              <TooltipTrigger render={<Button variant="destructive" onClick={() => setStopping(true)} />}><Square /> Stop run</TooltipTrigger>
            ) : (
              <TooltipTrigger render={<Button onClick={() => setBuilding(true)} disabled={!options} />}><Play /> New run</TooltipTrigger>
            )}
            <TooltipContent side="bottom" className="max-w-xs">
              {running ? `${runName(running)}: ${running.checked} of ${running.total} checked. Stopping keeps the results so far.` : "Choose actions and a scorer, and send a new run to Kaggle"}
            </TooltipContent>
          </Tooltip></WithInfo>
        </div>
      </div>
      {offline && (
        <p role="alert" className="bg-missed px-6 py-2 text-sm text-white">
          The dashboard&apos;s backend isn&apos;t answering. Start it again with start.sh.
        </p>
      )}
      {options && <RunBuilder open={building} onOpenChange={setBuilding} options={options} />}
      <Dialog open={stopping} onOpenChange={setStopping}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stop the run in progress?</DialogTitle>
            <DialogDescription>
              {running && `${runName(running)}, ${running.checked} of ${running.total} checked. `}Results so far are kept here. Kaggle can&apos;t pause a run, so this deletes the dashboard&apos;s own notebook there
              (watcher-dashboard-run). The next run makes a new one.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <WithInfo inline name="Keep running"><DialogClose render={<Button variant="outline" />}>Keep running</DialogClose></WithInfo>
            <WithInfo inline name="Stop run" topic="stop-the-run"><Button variant="destructive" onClick={stop}>Stop run</Button></WithInfo>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
