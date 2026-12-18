"use client";

import { useState } from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Help } from "./parts";

export function Field({ label, help, error, children, className, aside }: {
  label: React.ReactNode; help?: React.ReactNode; error?: string; children: React.ReactNode; className?: string; aside?: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium">{label}{help && <Help text={help} />}</span>
        {aside && <span className="font-mono text-xs text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {children}
      {error && <p className="text-xs text-missed">{error}</p>}
    </div>
  );
}

/** A number box that only reports a value once it is a real number, so typing "0." doesn't jump around. */
export function NumberField({ label, help, value, onChange, min, max, step, error, nullable, placeholder }: {
  label: React.ReactNode; help?: React.ReactNode; value: number | null | undefined; onChange: (value: number | null) => void;
  min?: number; max?: number; step?: number | "any"; error?: string; nullable?: boolean; placeholder?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value == null ? "" : String(value));
  return (
    <Field label={label} help={help} error={error}>
      <Input type="number" inputMode="decimal" value={shown} min={min} max={max} step={step ?? "any"} placeholder={placeholder}
        aria-invalid={Boolean(error)} className="h-8 font-mono text-sm tabular-nums"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (text === null) return;
          const parsed = Number(text);
          if (text.trim() === "" && nullable) onChange(null);
          else if (text.trim() !== "" && Number.isFinite(parsed)) onChange(parsed);
          setText(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") (event.target as HTMLInputElement).blur();
        }} />
    </Field>
  );
}

export function SliderField({ label, help, value, onChange, min, max, step, format = String }: {
  label: React.ReactNode; help?: React.ReactNode; value: number; onChange: (value: number) => void; min: number; max: number;
  step: number; format?: (value: number) => string;
}) {
  const [moving, setMoving] = useState<number | null>(null);
  const shown = moving ?? value;
  return (
    <Field label={label} help={help} aside={format(shown)}>
      <Slider aria-label={typeof label === "string" ? label : undefined} value={[shown]} min={min} max={max} step={step}
        onValueChange={(next) => setMoving(Array.isArray(next) ? next[0] : (next as number))}
        onValueCommitted={(next) => {
          onChange(Array.isArray(next) ? next[0] : (next as number));
          setMoving(null);
        }} />
    </Field>
  );
}

export function SelectField<T extends string>({ label, help, value, onChange, options, error }: {
  label: React.ReactNode; help?: React.ReactNode; value: T; onChange: (value: T) => void;
  options: { value: T; label: string; hint?: string }[]; error?: string;
}) {
  return (
    <Field label={label} help={help} error={error}>
      <Select value={value} onValueChange={(next) => next && onChange(next as T)}>
        <SelectTrigger className="h-8 w-full bg-background text-sm" aria-label={typeof label === "string" ? label : undefined}>
          <SelectValue>{options.find((o) => o.value === value)?.label}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="flex flex-col">
                <span>{option.label}</span>
                {option.hint && <span className="text-xs text-muted-foreground">{option.hint}</span>}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function SwitchField({ label, help, checked, onChange, disabled }: {
  label: React.ReactNode; help?: React.ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className={cn("flex items-center justify-between gap-3 text-xs font-medium", disabled && "opacity-50")}>
      <span className="flex items-center gap-1.5">{label}{help && <Help text={help} />}</span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </label>
  );
}

export function Segmented<T extends string>({ label, help, value, onChange, options, className }: {
  label?: React.ReactNode; help?: React.ReactNode; value: T; onChange: (value: T) => void; options: { value: T; label: string }[];
  className?: string;
}) {
  const group = (
    <ToggleGroup variant="outline" size="sm" value={[value]} className={cn("w-full flex-wrap", className)}
      onValueChange={(next) => next[0] && onChange(next[0] as T)}>
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value} className="grow px-2.5 text-xs whitespace-nowrap data-[pressed]:bg-primary data-[pressed]:text-primary-foreground">
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
  return label ? <Field label={label} help={help}>{group}</Field> : group;
}
