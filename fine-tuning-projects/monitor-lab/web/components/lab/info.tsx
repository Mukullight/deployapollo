"use client";

import { ArrowUpRight, CircleHelp } from "lucide-react";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { testSetName } from "@/lib/format";
import { DOCS_URL, TOPICS } from "@/lib/topics";

/** "2 · Severity scale" → "Severity scale": a step's number is about its place on the page, not what it means. */
const plain = (name: string) => name.replace(/^\d+ · /, "");

/** "Severity 1–10" → "severity-1-10": how lib/topics.ts names each entry. */
export const topicId = (name: string) => plain(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/**
 * The small "?" beside a name. Hovering, focusing or selecting it opens a card: the name, what it means, and a link to
 * its section of the docs. The text and the section come from lib/topics.ts; until they are written the card says so.
 *
 * It is a button, so it goes beside another button or link, never inside one.
 */
export function InfoButton({ name, about, topic, on, className }: {
  /** The name it explains, as the page shows it. Also the card's heading. */
  name: string;
  /** The page's own explanation, for when it depends on the data. An entry in lib/topics.ts wins over it. */
  about?: React.ReactNode;
  /** Its entry in lib/topics.ts, when that is not simply the name (a name with a number in it, or one that means two things). */
  topic?: string;
  /** It sits on something selected, so on the primary colour. */
  on?: boolean;
  className?: string;
}) {
  const id = topic ?? topicId(name);
  const entry = TOPICS[id];
  const text = entry?.about || about;
  // A section is "page.html#id" in the multi-page docs, or a bare id on the docs' first page
  const link = DOCS_URL && entry?.section ? `${DOCS_URL}/${entry.section.includes(".html") ? entry.section : `index.html#${entry.section}`}` : null;
  // Cards open from inside rows, tiles and labels that act on a click themselves: this one stops here
  const keep = (event: React.SyntheticEvent) => event.stopPropagation();
  return (
    <Popover>
      <PopoverTrigger openOnHover delay={200} closeDelay={120} data-topic={id} aria-label={`About ${plain(name)}`} onClick={keep}
        className={cn("relative inline-grid size-3.5 shrink-0 cursor-help place-items-center rounded-full align-middle text-muted-foreground/70 transition-colors after:absolute after:-inset-1.5 hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring data-popup-open:text-foreground",
          on && "text-primary-foreground/70 hover:text-primary-foreground focus-visible:text-primary-foreground data-popup-open:text-primary-foreground", className)}>
        <CircleHelp className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent onClick={keep} className="space-y-1.5 text-left font-normal tracking-normal whitespace-normal normal-case">
        <PopoverTitle>{plain(name)}</PopoverTitle>
        <PopoverDescription className={cn(!text && "italic")} render={<div />}>{text || "Description to be added."}</PopoverDescription>
        <div className="border-t pt-1.5 text-xs">
          {link ? (
            <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium underline-offset-2 hover:underline">
              Read more in the docs <ArrowUpRight className="size-3" aria-hidden />
            </a>
          ) : <span className="text-muted-foreground italic">Docs section to be linked.</span>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A test set as a choice in a Segmented, with its entry in lib/topics.ts. */
export const testSetOption = (set: string) => ({ value: set, label: testSetName(set), topic: `test-set-${topicId(set)}` });

/** The "?" at the end of a menu entry, on the menu's dark background. */
export const IN_MENU = "absolute top-2.25 right-2.5 text-sidebar-foreground/70 hover:text-white focus-visible:text-white data-popup-open:text-white";

/** A name with its "?" after it, for table headings and definition lists. */
export function Named({ children, name, className, ...info }: {
  /** What the page shows, when it is not just the name. */
  children?: React.ReactNode; name: string; about?: React.ReactNode; topic?: string; className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {children ?? name}
      <InfoButton name={name} {...info} />
    </span>
  );
}

/**
 * Puts the "?" on something that is itself a button or a link. By default it sits in the top corner, and the button leaves
 * room for it (pr-5). inline puts it at the end of a one-line button and makes the room itself. beside puts it after a
 * button with no room inside, such as one that is only an icon.
 *
 * Every button in Monitor lab has one: wrap a new button in this and give it an entry in lib/topics.ts.
 */
export function WithInfo({ children, className, inline, beside, corner = inline ? "top-1/2 right-2 -translate-y-1/2" : "top-3.5 right-3", ...info }: {
  children: React.ReactNode; name: string; about?: React.ReactNode; topic?: string; on?: boolean; className?: string;
  inline?: boolean;
  beside?: boolean;
  /** Where it goes, as position classes. */
  corner?: string;
}) {
  if (beside) return <span className={cn("inline-flex shrink-0 items-center gap-1", className)}>{children}<InfoButton {...info} /></span>;
  return (
    <div className={cn("relative", inline && "*:first:pr-7", className)}>
      {children}
      <InfoButton {...info} className={cn("absolute z-10", corner)} />
    </div>
  );
}
