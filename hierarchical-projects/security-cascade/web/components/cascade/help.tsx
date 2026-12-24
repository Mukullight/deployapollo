"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { IN_MENU, InfoButton, WithInfo } from "./info";

/** The heading of USAGE.md that explains each page. The guide opens there. */
const SECTIONS: Record<string, string> = {
  "/": "Overview",
  "/catalog": "Failure modes",
  "/data": "Data",
  "/coverage": "Coverage",
  "/monitors": "Monitor tuning",
  "/cascade": "Cascade designer",
  "/alerts": "Alert queue",
  "/compare": "Compare policies",
  "/inspect": "Inspector",
  "/runs": "Runs",
  "/runs/new": "New run",
};

type Block = { kind: "h1" | "h2" | "h3" | "p" | "ul" | "ol" | "code"; lines: string[] };

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Just enough Markdown for USAGE.md: headings, paragraphs, lists and code blocks. */
function parse(doc: string): Block[] {
  const blocks: Block[] = [];
  const lines = doc.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].startsWith("```")) code.push(lines[i]);
      blocks.push({ kind: "code", lines: code });
      continue;
    }
    const heading = line.match(/^(#{1,3}) (.+)$/);
    if (heading) {
      blocks.push({ kind: `h${heading[1].length}` as Block["kind"], lines: [heading[2]] });
      continue;
    }
    if (!line.trim()) continue;
    const item = line.match(/^(- |\d+\. )(.*)$/);
    const kind: Block["kind"] = item ? (item[1] === "- " ? "ul" : "ol") : "p";
    const text = item ? item[2] : line.trim();
    const last = blocks.at(-1);
    if (last?.kind === kind && lines[i - 1]?.trim()) {
      if (kind === "p") last.lines[0] += ` ${text}`;
      else last.lines.push(text);
    } else blocks.push({ kind, lines: [text] });
  }
  return blocks;
}

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**"))
      return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
      return <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link)
      return <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-2">{link[1]}</a>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const HelpContext = createContext<(() => void) | null>(null);

/** Opens the guide. The top bar button, the sidebar entry and the ? key share one panel. */
export function useOpenHelp() {
  const open = useContext(HelpContext);
  if (!open) throw new Error("Help buttons must sit inside <HelpProvider>");
  return open;
}

/** The guide panel: USAGE.md, opened at the section for the page on screen. ? on the keyboard opens it too. */
export function HelpProvider({ doc, children }: { doc: string; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const blocks = useMemo(() => parse(doc), [doc]);
  const title = blocks.find((block) => block.kind === "h1")?.lines[0] ?? "Help";
  const sections = blocks.filter((block) => block.kind === "h2").map((block) => block.lines[0]);
  const here = SECTIONS[path] ?? (path.startsWith("/runs/") ? "Run" : undefined);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]");
      if (event.key !== "?" || event.metaKey || event.ctrlKey || typing) return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || !here) return;
    const timer = window.setTimeout(() => body.current?.querySelector(`#help-${slug(here)}`)?.scrollIntoView({ block: "start" }), 60);
    return () => window.clearTimeout(timer);
  }, [open, here]);

  const jump = (heading: string) => body.current?.querySelector(`#help-${slug(heading)}`)?.scrollIntoView({ block: "start", behavior: "smooth" });

  const show = useCallback(() => setOpen(true), []);

  return (
    <HelpContext.Provider value={show}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="flex max-h-[min(88dvh,60rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="relative border-b p-5 pr-20">
            <WithInfo beside name="Close the guide" className="absolute top-4 right-4"><DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Close the guide" title="Close (Esc)" />}><X /></DialogClose></WithInfo>
            <DialogTitle className="text-base">{title}</DialogTitle>
            <DialogDescription>{here ? `Opened at "${here}", the page on screen.` : "The whole guide, from USAGE.md."}</DialogDescription>
            <nav aria-label="Sections of the guide" className="mt-2 flex flex-wrap gap-1.5">
              {sections.map((heading) => (
                <WithInfo key={heading} name={heading} topic="guide-section" inline on={heading === here}
                  about={`Jumps to "${heading}" in this guide.${heading === here ? " It explains the page on screen." : ""}`}><button type="button" onClick={() => jump(heading)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${heading === here ? "border-foreground bg-foreground text-background hover:bg-foreground" : "text-muted-foreground"}`}>
                  {heading}
                </button></WithInfo>
              ))}
            </nav>
          </DialogHeader>
          <div ref={body} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pt-2 pb-10 text-sm leading-relaxed text-muted-foreground">
            {blocks.map((block, i) => {
              const text = block.lines[0];
              switch (block.kind) {
                case "h1":
                  return null;
                case "h2":
                  return (
                    <h3 key={i} id={`help-${slug(text)}`} className="scroll-mt-3 pt-5 text-[15px] font-semibold text-foreground">
                      {text}
                      {text === here && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 align-middle text-xs font-medium text-accent-foreground">This page</span>}
                    </h3>
                  );
                case "h3":
                  return <h4 key={i} className="pt-2 font-semibold text-foreground">{text}</h4>;
                case "p":
                  return <p key={i}>{inline(text)}</p>;
                case "ul":
                case "ol": {
                  const List = block.kind === "ul" ? "ul" : "ol";
                  return (
                    <List key={i} className={`space-y-1.5 pl-5 ${block.kind === "ul" ? "list-disc" : "list-decimal"}`}>
                      {block.lines.map((line, j) => <li key={j}>{inline(line)}</li>)}
                    </List>
                  );
                }
                case "code":
                  return <pre key={i} className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs text-foreground">{block.lines.join("\n")}</pre>;
              }
            })}
          </div>
        </DialogContent>
      </Dialog>
    </HelpContext.Provider>
  );
}

/** The Help button in the top bar */
export function HelpButton() {
  const open = useOpenHelp();
  return (
    <WithInfo beside name="Help" topic="help"><Button variant="ghost" aria-label="Help: how to use this dashboard (?)" title="Help (?)" onClick={open}>
      <BookOpen /> <span className="hidden sm:inline">Help</span>
    </Button></WithInfo>
  );
}

/** The Help entry in the sidebar. On a phone it closes the sidebar first, so the guide is not hidden behind it. */
export function HelpMenuItem() {
  const open = useOpenHelp();
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton tooltip="Help (?)" aria-label="Help: how to use this dashboard (?)"
        onClick={() => {
          if (isMobile) setOpenMobile(false);
          open();
        }}>
        <BookOpen />
        <span>Help and guide</span>
      </SidebarMenuButton>
      <InfoButton name="Help and guide" topic="help" className={IN_MENU} />
    </SidebarMenuItem>
  );
}
