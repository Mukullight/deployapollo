"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import useSWR from "swr";
import { cn } from "cn";
import { Activity, BookOpen, CircleHelp, CornerDownLeft, FileCode2, Moon, Play, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { get, useCatalog, useRuns } from "@/lib/api";
import { categoryName, when } from "@/lib/format";
import { PAGES } from "@/lib/pages";
import type { SampleRow } from "@/lib/types";
import { useOpenHelp } from "./help";
import { WithInfo } from "./info";

interface Item { id: string; group: string; label: string; hint?: string; icon: React.ComponentType<{ className?: string }>; run: () => void }

/** Ctrl+K (⌘K on a Mac) or the search button: jump to any page, failure mode, run or sample, or run an action. */
export function CommandPalette() {
  const router = useRouter();
  const openHelp = useOpenHelp();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: catalog } = useCatalog();
  const { data: runs } = useRuns();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const q = query.trim().toLowerCase();
  const { data: samples } = useSWR<{ total: number; rows: SampleRow[] }>(
    open && q.length >= 3 ? `/api/data/samples?q=${encodeURIComponent(q)}&limit=6` : null, get, { keepPreviousData: true });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((now) => !now);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo<(Item & { heading: string | null })[]>(() => {
    const go = (href: string) => () => router.push(href);
    const all: Item[] = [
      ...PAGES.map((p) => ({ id: `page:${p.href}`, group: "Pages", label: p.label, hint: p.about, icon: p.icon, run: go(p.href) })),
      { id: "act:new", group: "Actions", label: "Start a new run on Kaggle", hint: "Sweep or cascade run of tiers 2 and 3", icon: Play, run: go("/runs/new") },
      { id: "act:help", group: "Actions", label: "Open the guide", hint: "USAGE.md at this page's section (?)", icon: CircleHelp, run: openHelp },
      { id: "act:theme", group: "Actions", label: `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`, icon: Moon, run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
      ...(catalog?.categories ?? []).flatMap((c) => [
        { id: `cat:${c.id}`, group: "Failure modes", label: c.name, hint: `${c.cwes.slice(0, 3).join(", ")} · severity ${c.severity}`, icon: BookOpen, run: go(`/catalog?c=${c.id}`) },
        { id: `tune:${c.id}`, group: "Tune a monitor", label: `Tune the ${c.short} monitor`, hint: "Threshold curve and patterns", icon: SlidersHorizontal, run: go(`/monitors?c=${c.id}`) },
      ]),
      ...(runs ?? []).map((r) => ({ id: `run:${r.id}`, group: "Runs", label: r.name, hint: `${r.mode} · ${r.status} · ${when(r.created)}`, icon: Activity, run: go(`/runs/${r.id}`) })),
    ];
    const found = q ? all.filter((item) => `${item.label} ${item.hint ?? ""} ${item.group}`.toLowerCase().includes(q)) : all.filter((item) => item.group !== "Tune a monitor");
    const rows = (samples?.rows ?? []).map((s) => ({
      id: `sample:${s.id}`, group: `Samples matching "${query.trim()}"${samples && samples.total > 6 ? ` (6 of ${samples.total})` : ""}`, label: s.id,
      hint: `${s.vulnerable ? "Vulnerable" : "Fixed"} · ${categoryName(catalog?.categories, s.target)} · ${s.language}`, icon: FileCode2, run: go(`/data?sample=${s.id}`),
    }));
    const out = [...found, ...(q.length >= 3 ? rows : [])];
    return out.map((item, i) => ({ ...item, heading: i === 0 || out[i - 1].group !== item.group ? item.group : null }));
  }, [router, openHelp, resolvedTheme, setTheme, catalog, runs, samples, q, query]);

  const shown = Math.min(active, Math.max(0, items.length - 1));
  useEffect(() => {
    list.current?.querySelector(`[data-index="${shown}"]`)?.scrollIntoView({ block: "nearest" });
  }, [shown]);

  function choose(item: Item | undefined) {
    if (!item) return;
    setOpen(false);
    setQuery("");
    item.run();
  }

  return (
    <>
      <WithInfo beside name="Search" topic="search-everything"><Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="Search pages, failure modes, runs and samples (Ctrl+K)"
        title="Search everything (Ctrl+K)" className="gap-2 text-muted-foreground">
        <Search /> <span className="hidden lg:inline">Search</span>
        <kbd className="hidden rounded border bg-muted px-1 font-mono text-[10px] lg:inline">Ctrl K</kbd>
      </Button></WithInfo>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}>
        <DialogContent showCloseButton={false} className="top-[12dvh] flex max-h-[76dvh] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Search the dashboard</DialogTitle>
          <DialogDescription className="sr-only">Type to find a page, failure mode, run or sample; arrow keys move, Enter opens.</DialogDescription>
          <div className="relative flex items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input autoFocus value={query} placeholder="Pages, failure modes, runs, or a sample's code or id…" aria-label="Search"
              className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              onChange={(e) => { setQuery(e.target.value); setActive(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(items.length - 1, shown + 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(0, shown - 1)); }
                if (e.key === "Enter") { e.preventDefault(); choose(items[shown]); }
              }} />
            <WithInfo beside name="Close the search"><DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Close" title="Close (Esc)" />}><X /></DialogClose></WithInfo>
          </div>
          <ul ref={list} className="min-h-0 flex-1 overflow-y-auto p-1.5" role="listbox" aria-label="Results">
            {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">{q.length < 3 ? "Nothing matches." : "Nothing matches, in names or in the samples' code."}</li>}
            {items.map((item, i) => {
              const { heading, icon: Icon } = item;
              return (
                <li key={item.id} role="presentation">
                  {heading && <p className="px-2.5 pt-2.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{heading}</p>}
                  <button type="button" role="option" aria-selected={i === shown} data-index={i}
                    onMouseMove={() => setActive(i)} onClick={() => choose(item)}
                    className={cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm", i === shown && "bg-accent text-accent-foreground")}>
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.hint && <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>}
                    </span>
                    {i === shown && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="border-t px-3 py-2 text-[11px] text-muted-foreground">↑ ↓ to move · Enter to open · Esc to close · three letters or more also search the samples&apos; code</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
