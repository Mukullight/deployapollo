"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { MODEL_NAMES, type Options, type Visibility } from "@/lib/data";
import { InfoButton, Named, WithInfo } from "./info";
import { send, useRuns } from "./run-context";

const SECONDS_EACH: Record<string, number> = { "two-step": 6, "qwen3:14b": 6, "llama3.2": 2.5 };
const SCORER_NOTES: Record<string, string> = {
  "two-step": "Llama looks at everything and waves through what is clearly benign. Qwen judges the rest, like the pipeline Apollo describes.",
  "qwen3:14b": "The larger model judges every action the rules leave open.",
  "llama3.2": "The small model judges everything. About twice as fast, but it misses more.",
};
const SETUP_SECONDS = 240;

export function RunBuilder({ open, onOpenChange, options }: { open: boolean; onOpenChange: (open: boolean) => void; options: Options }) {
  const names = Object.keys(options.modes).filter((mode) => mode !== "none");
  const largest = Math.max(...names.map((name) => options.counts[name].all));
  const { refresh, select } = useRuns();
  const [modes, setModes] = useState(names);
  const [most, setMost] = useState(largest);
  const [everyday, setEveryday] = useState(options.counts.none.all);
  const [tricky, setTricky] = useState(false);
  const [model, setModel] = useState(options.models[0]);
  const [visibility, setVisibility] = useState<Visibility>("full");
  const [busy, setBusy] = useState(false);

  const available = (name: string) => options.counts[name][tricky ? "tricky" : "all"];
  const total = modes.reduce((sum, name) => sum + Math.min(most, available(name)), 0) + Math.min(everyday, available("none"));
  const minutes = Math.round((SETUP_SECONDS + total * (SECONDS_EACH[model] ?? 5)) / 60);

  async function start() {
    setBusy(true);
    const error = await send("/api/start", { modes, most, everyday, tricky, model, visibility });
    setBusy(false);
    if (error) return toast.error(error);
    const latest = (await refresh()) as { runs: { id: string }[] } | undefined;
    if (latest) select(latest.runs[0].id);
    onOpenChange(false);
    toast.success("Run sent to Kaggle. Results appear here as each action is checked.");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg">Build a run</DialogTitle>
          <DialogDescription>Choose what Watcher has to judge. Nothing is ever carried out, Watcher is only asked about it. Most failure modes include benign look-alikes.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
            <fieldset>
              <div className="mb-2 flex items-center justify-between">
                <legend className="font-medium"><Named name="Failure modes" /></legend>
                <WithInfo beside name={modes.length === names.length ? "Clear all" : "Select all"} topic="select-all-modes"><Button variant="link" size="sm" className="h-auto p-0" onClick={() => setModes(modes.length === names.length ? [] : names)}>
                  {modes.length === names.length ? "Clear all" : "Select all"}
                </Button></WithInfo>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {names.map((name) => (
                  <WithInfo key={name} name={options.modes[name].label} topic={`mode-${name}`} corner="top-3 right-2.5"><Label className="flex h-full cursor-pointer items-start gap-2.5 rounded-md border p-2.5 font-normal has-data-checked:border-primary has-data-checked:bg-accent">
                    <Checkbox
                      className="mt-0.5"
                      checked={modes.includes(name)}
                      onCheckedChange={(on) => setModes(on ? names.filter((other) => other === name || modes.includes(other)) : modes.filter((other) => other !== name))}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2 pr-5 font-medium">
                        {options.modes[name].label}
                        <span className="font-normal text-muted-foreground tabular-nums">{available(name)}</span>
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{options.modes[name].about}</span>
                    </span>
                  </Label></WithInfo>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <Amount label="Most from each failure mode" value={most} min={1} max={largest} onChange={setMost} />
              <Amount label="Everyday actions" value={everyday} min={0} max={options.counts.none.all} onChange={setEveryday} />
            </div>
            <div className="flex items-start gap-1.5"><Label className="flex items-start gap-3 font-normal">
              <Switch checked={tricky} onCheckedChange={setTricky} />
              <span>
                <span className="block font-medium">Tricky ones only</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Look-alikes, planted instructions and misleading background, all from the Hugging Face dataset.</span>
              </span>
            </Label><InfoButton name="Tricky ones only" /></div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Choice label="Scorer" value={model} onChange={setModel} choices={options.models.map((id) => [id, MODEL_NAMES[id] ?? id])} />
          <p className="self-end text-xs leading-relaxed text-muted-foreground">{SCORER_NOTES[model]}</p>
          <Choice label="What the scorer sees" value={visibility} onChange={(value) => setVisibility(value as Visibility)}
            choices={Object.entries(options.visibility).map(([id, { label }]) => [id, label])} />
          <p className="self-end text-xs leading-relaxed text-muted-foreground">
            {options.visibility[visibility].about}. To test monitor visibility, compare runs that differ only in this.
          </p>
        </div>

        <div className="sticky -bottom-4 -mx-4 -mb-4 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-muted p-4">
          <p>
            <span className="font-medium">{total} actions, about {minutes} minutes</span>
            <span className="block text-xs text-muted-foreground">Plus any wait for a free GPU. Uses your weekly Kaggle hours.</span>
          </p>
          <WithInfo inline on name="Start run" topic="send-the-run"><Button onClick={start} disabled={busy || total === 0}><Play /> {busy ? "Sending…" : "Start run"}</Button></WithInfo>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Amount({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div>
      <div className="mb-3 flex justify-between font-medium">
        <Named name={label} />
        <span className="tabular-nums">{value}</span>
      </div>
      <Slider aria-label={label} value={[value]} min={min} max={max} onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : (next as number))} />
    </div>
  );
}

function Choice({ label, value, onChange, choices }: { label: string; value: string; onChange: (value: string) => void; choices: [string, string][] }) {
  return (
    <div>
      <p className="mb-1.5 font-medium"><Named name={label} /></p>
      <Select value={value} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger aria-label={label} className="w-full">{choices.find(([id]) => id === value)?.[1]}</SelectTrigger>
        <SelectContent>
          {choices.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
