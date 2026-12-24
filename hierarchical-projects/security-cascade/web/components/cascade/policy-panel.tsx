"use client";

import { useId } from "react";
import Link from "next/link";
import { cn } from "cn";
import { SlidersHorizontal } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { categoryName, TIER } from "@/lib/format";
import type { Category, Policy } from "@/lib/types";
import { InfoButton, WithInfo } from "./info";
import { FieldName, Swatch } from "./parts";

export const POLICY_KEY = "security-cascade:policy";

function Row({ label, help, value, children }: { label: string; help: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <FieldName name={label} about={help} />
        {value && <span className="font-mono text-muted-foreground tabular-nums">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Tier({ n, on, onToggle, available, children }: {
  n: 1 | 2 | 3; on: boolean; onToggle?: (on: boolean) => void; available: boolean; children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-3 rounded-lg border p-3", !on && "opacity-70")}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold"><Swatch color={TIER[n].color} />{TIER[n].label}<InfoButton name={TIER[n].label} /></span>
        {onToggle && <Switch checked={on && available} disabled={!available} onCheckedChange={onToggle} aria-label={`Use ${TIER[n].label}`} />}
      </div>
      {!available && <p className="text-xs text-muted-foreground">No answers from this tier in the chosen data. Run it on Kaggle to replay it here.</p>}
      {on && available && children}
    </div>
  );
}

/** Every setting of the escalation policy. Changes apply as they are made. */
export function PolicyPanel({ policy, onChange, categories, available }: {
  policy: Policy; onChange: (policy: Policy) => void; categories: Category[]; available: { t2: boolean; t3: boolean };
}) {
  const set = (changes: Partial<Policy>) => onChange({ ...policy, ...changes });
  const always = new Set(policy.always_tier2);
  const findings = useId();
  return (
    <div className="space-y-3">
      <Tier n={1} on available>
        <Row label="Flag at score" value={policy.t1_threshold.toFixed(2)}
          help="A category is flagged for the next tier when its pattern score reaches this. Lower flags more: higher recall, more work for the tiers above.">
          <Slider min={0} max={1} step={0.05} value={[policy.t1_threshold]} onValueChange={(v) => set({ t1_threshold: (v as number[])[0] })} aria-label="Tier 1 threshold" />
          <Link href="/monitors" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:underline"
            title={Object.keys(policy.t1_overrides).length ? Object.entries(policy.t1_overrides).map(([c, t]) => `${categoryName(categories, c)} ${t.toFixed(2)}`).join(", ") : "Give a weak or noisy monitor its own threshold"}>
            <SlidersHorizontal className="size-3.5" />
            {Object.keys(policy.t1_overrides).length ? `${Object.keys(policy.t1_overrides).length} categories have their own threshold` : "Per-category thresholds"}
          </Link>
        </Row>
        <Row label="Always send to tier 2" help="Categories with weak patterns (access control, for one) can skip tier 1 and always go to their specialist. Costs one specialist call per sample each.">
          <div className="flex flex-wrap gap-1">
            {categories.map((c) => (
              <WithInfo key={c.id} inline name={c.name} topic={`category-${c.id}`} about={c.summary} on={always.has(c.id)}><button type="button" onClick={() => set({ always_tier2: always.has(c.id) ? policy.always_tier2.filter((x) => x !== c.id) : [...policy.always_tier2, c.id] })}
                className={cn("rounded-full border px-2 py-0.5 text-[11px] transition-colors hover:bg-accent", always.has(c.id) && "border-foreground bg-foreground text-background hover:bg-foreground/90")}
                aria-pressed={always.has(c.id)} title={always.has(c.id) ? `${c.name}: every applicable sample goes to its specialist. Select to stop` : `Send every applicable sample to the ${c.short} specialist, even when tier 1 is silent`}>
                {categoryName(categories, c.id)}
              </button></WithInfo>
            ))}
          </div>
        </Row>
      </Tier>
      <Tier n={2} on={policy.use_t2} onToggle={(on) => set({ use_t2: on })} available={available.t2}>
        <Row label="Drop below · alert at" value={`${policy.t2_dismiss.toFixed(2)} · ${policy.t2_alert.toFixed(2)}`}
          help="The specialist's P(yes). Below the first value it drops the flag; at or above the second it raises the alert itself; anything between is escalated to tier 3.">
          <Slider min={0} max={1} step={0.01} value={[policy.t2_dismiss, Math.min(1, policy.t2_alert)]}
            onValueChange={(v) => { const [a, b] = v as number[]; set({ t2_dismiss: Math.min(a, b), t2_alert: Math.max(a, b) }); }} aria-label="Tier 2 thresholds" />
        </Row>
      </Tier>
      <Tier n={3} on={policy.use_t3} onToggle={(on) => set({ use_t3: on })} available={available.t3}>
        <Row label="Alert at likelihood" value={policy.t3_threshold.toFixed(2)} help="The investigator's likelihood for an escalated category needed to raise its alert.">
          <Slider min={0} max={1} step={0.05} value={[policy.t3_threshold]} onValueChange={(v) => set({ t3_threshold: (v as number[])[0] })} aria-label="Tier 3 threshold" />
        </Row>
        <div className="flex items-center justify-between gap-2 text-xs">
          <FieldName name="Count its own new findings" htmlFor={findings} about="The investigator reads the whole file and may report categories nobody flagged. On: those raise alerts too (more catches, more false alarms)." />
          <Switch id={findings} checked={policy.t3_new_findings} onCheckedChange={(on) => set({ t3_new_findings: on })} aria-label="Count new findings" />
        </div>
      </Tier>
      <div className="space-y-2 rounded-lg border border-dashed p-3">
        <FieldName name="Escalated flags nobody resolves" about="When tier 3 is off, or did not answer for a sample, an escalated flag either becomes an alert (safe side) or is dropped (quiet side)." />
        <div className="flex gap-1">
          {(["alert", "dismiss"] as const).map((choice) => (
            <WithInfo key={choice} inline name={choice === "alert" ? "Raise an alert" : "Drop them"} topic={`unresolved-${choice}`} on={policy.unresolved === choice} className="flex-1"><button type="button" onClick={() => set({ unresolved: choice })} aria-pressed={policy.unresolved === choice}
              title={choice === "alert" ? "Careful: an unanswered escalation becomes an alert" : "Cheap: an unanswered escalation is dropped"}
              className={cn("w-full rounded-md border px-2 py-1 text-xs hover:bg-accent", policy.unresolved === choice && "border-foreground bg-foreground text-background hover:bg-foreground/90")}>
              {choice === "alert" ? "Raise an alert" : "Drop them"}
            </button></WithInfo>
          ))}
        </div>
      </div>
    </div>
  );
}
