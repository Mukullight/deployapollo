"use client";

import Link from "next/link";
import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Side = "top" | "bottom" | "left" | "right";

/**
 * Any element with a readout on hover and keyboard focus, and optionally a click-through.
 * With href it is a link, with onClick a button, and with neither a focusable span, which is
 * the one to use inside a row that is already a button or a link.
 */
export function Hint({ tip, href, onClick, go, label, side, nested, className, style, children }: {
  /** What hovering or focusing shows. Values first, then what they mean. */
  tip: React.ReactNode;
  href?: string;
  onClick?: () => void;
  /** What selecting it does, shown under the readout. */
  go?: string;
  label?: string;
  side?: Side;
  /** Inside a row that is already a button or link: hover only, and keyboard focus stays on the row. */
  nested?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const acts = Boolean(href || onClick);
  const render = href ? <Link href={href} onClick={onClick} /> : onClick ? <button type="button" onClick={onClick} /> : <span tabIndex={nested ? undefined : 0} />;
  return (
    <Tooltip>
      <TooltipTrigger render={render} aria-label={label} style={style}
        className={cn("rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring", acts ? "cursor-pointer" : "cursor-help", className)}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} className="block max-w-xs text-pretty">
        {tip}
        {acts && <span className="mt-1 block opacity-70">{go ?? (href ? "Select to see them" : "Select to choose this")}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

/** The readout's own layout: a strong value, then a quieter line. */
export function Tip({ value, children }: { value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <span className="block font-semibold">{value}</span>
      {children && <span className="mt-0.5 block">{children}</span>}
    </>
  );
}
