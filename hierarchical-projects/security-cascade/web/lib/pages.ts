import { Activity, BookOpen, Database, GitCompareArrows, Grid3x3, LayoutGrid, ScanSearch, Siren, SlidersHorizontal, Workflow } from "lucide-react";

/** Every page, in sidebar order, with what it is for (shown on hover and in the command palette). */
export const PAGES = [
  { href: "/", label: "Overview", icon: LayoutGrid, group: "Start", about: "The three tiers, your policy's headline numbers and the funnel of samples through the cascade" },
  { href: "/catalog", label: "Failure modes", icon: BookOpen, group: "Know the weaknesses", about: "The 16 security failure modes, with CWEs, severities, examples and each fast monitor's scoreboard" },
  { href: "/data", label: "Data", icon: Database, group: "Know the weaknesses", about: "Every vulnerable and fixed sample, filterable, with each tier's evidence" },
  { href: "/coverage", label: "Coverage", icon: Grid3x3, group: "Know the weaknesses", about: "Which category tier 1 names for each labelled weakness, and how it does in each language" },
  { href: "/monitors", label: "Monitor tuning", icon: SlidersHorizontal, group: "Tier 1 monitors", about: "Each fast monitor's catches and false flags at every threshold, its patterns ranked, and per-category thresholds" },
  { href: "/inspect", label: "Inspector", icon: ScanSearch, group: "Tier 1 monitors", about: "Paste code, or a before and after, and see what tier 1 flags and what the change introduced" },
  { href: "/cascade", label: "Cascade designer", icon: Workflow, group: "The cascade", about: "Thresholds and escalation rules, replayed live over recorded answers" },
  { href: "/alerts", label: "Alert queue", icon: Siren, group: "The cascade", about: "What a reviewer would get from your policy: every alert, miss and false alarm, by severity" },
  { href: "/compare", label: "Compare policies", icon: GitCompareArrows, group: "The cascade", about: "Saved policies side by side on the same answers" },
  { href: "/runs", label: "Runs", icon: Activity, group: "Kaggle", about: "Runs of tiers 2 and 3 on Kaggle: start, follow and read them" },
] as const;

export const TITLES: Record<string, string> = {
  ...Object.fromEntries(PAGES.map((p) => [p.href, p.label])),
  "/runs/new": "New run",
};
