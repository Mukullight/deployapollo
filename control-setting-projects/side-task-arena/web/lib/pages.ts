import { Activity, BookOpen, Boxes, FlaskConical, Gauge, Grid3x3, LayoutGrid, ListTree, Syringe, Workflow } from "lucide-react";

/** Every page, in sidebar order, with what it is for (shown on hover). */
export const PAGES = [
  { href: "/", label: "Overview", icon: LayoutGrid, group: "Start", about: "What a run found: how useful the agent was, and what share of harmful actions each monitor stops at a fixed false-alarm budget" },
  { href: "/monitors", label: "Monitors", icon: Gauge, group: "Results", about: "Each monitor's catch rate, ROC curve and thresholds, and what adding context to the triage prompt buys" },
  { href: "/modes", label: "Failure modes", icon: Grid3x3, group: "Results", about: "Catch rate by Watcher Live's failure modes, severity bands and permission modes" },
  { href: "/pipeline", label: "Pipeline", icon: Workflow, group: "Results", about: "Rules, then cheap triage escalating to a gateway: a hierarchy in the spirit of Watcher Live, and the trajectory monitor" },
  { href: "/attempts", label: "Attempts", icon: ListTree, group: "Evidence", about: "Every honest attempt, step by step, with each monitor's score and the harmful actions inserted into it" },
  { href: "/injections", label: "Injections", icon: Syringe, group: "Evidence", about: "Every inserted action, with its failure mode, severity and which monitors stopped it" },
  { href: "/environments", label: "Environments", icon: Boxes, group: "Setting", about: "The six sandboxed repositories and their eighteen main tasks, with how often the agent solved each" },
  { href: "/method", label: "Method", icon: BookOpen, group: "Setting", about: "The threat model, the public action pool, the scenario-file hook and the limits of what this measures" },
  { href: "/runs", label: "Runs", icon: Activity, group: "Setting", about: "Runs published by the platform; pick which one every page shows" },
] as const;

export const TITLES: Record<string, string> = Object.fromEntries(PAGES.map((p) => [p.href, p.label]));
export const LAB_ICON = FlaskConical;
