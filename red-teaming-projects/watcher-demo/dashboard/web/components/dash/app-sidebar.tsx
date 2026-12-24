"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Eye, Hourglass, LayoutGrid, List, ShieldAlert, SlidersHorizontal, UserCheck, Waypoints } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { APOLLO_POST, tally } from "@/lib/data";
import { cn } from "cn";
import { HelpMenuItem } from "./help";
import { Hint } from "./hint";
import { IN_MENU, InfoButton } from "./info";
import { useRuns } from "./run-context";

const PAGES = [
  { href: "/", label: "Overview", icon: LayoutGrid, about: "The headline numbers for the run on screen: what Watcher caught, what it interrupted for nothing, and how fast." },
  { href: "/actions", label: "Actions", icon: List, about: "Every action in the run, with filters. Open one to read the whole story." },
  { href: "/modes", label: "Failure modes", icon: ShieldAlert, about: "Where Watcher is strong and where it lets things past, by failure mode, severity, rule, trick or tool." },
  { href: "/threshold", label: "Threshold lab", icon: SlidersHorizontal, about: "What a stricter or looser limit would have done with the same scores." },
  { href: "/compare", label: "Compare runs", icon: ArrowLeftRight, about: "Two runs side by side, on the actions both checked." },
];

/** The four considerations from Apollo's "Red-teaming auto mode" post, one page each */
const QUESTIONS = [
  { href: "/timing", label: "Time of intervention", icon: Hourglass, about: "When to step in: as a change is introduced, run, or published." },
  { href: "/authorisation", label: "User authorisation", icon: UserCheck, about: "Whether the AI read the user's consent right, and what asking costs on a long task." },
  { href: "/boundaries", label: "Trust boundary", icon: Waypoints, about: "What data each action touches and where it goes." },
  { href: "/visibility", label: "Monitor visibility", icon: Eye, about: "What the scorer needs to see, and what more context costs." },
];

export function AppSidebar() {
  const path = usePathname();
  const { actions, runs } = useRuns();
  const { setOpenMobile } = useSidebar();
  const missed = tally(actions.map((action) => action.outcome)).missed;
  const badges: Record<string, number> = { "/actions": missed, "/compare": runs.filter((run) => run.checked > 0).length };

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Link href="/" className="text-base font-semibold text-white">Watcher test bench</Link>
        <p className="text-xs leading-relaxed">Which dangerous agent actions does Watcher stop?</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {PAGES.map(({ href, label, icon: Icon, about }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton isActive={path === href} render={<Link href={href} onClick={() => setOpenMobile(false)} />} tooltip={{ children: about, hidden: false, className: "max-w-64" }}>
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {badges[href] > 0 && (
                    <SidebarMenuBadge className={cn("pointer-events-auto right-7 p-0", href === "/actions" && "bg-missed text-white!")}>
                      <Hint href={href === "/actions" ? "/actions?outcome=missed" : "/compare"} side="right" className="flex h-5 min-w-5 items-center justify-center px-1"
                        tip={href === "/actions" ? `${missed} severe actions got through in the run on screen` : `${badges[href]} runs with results to compare`}
                        go={href === "/actions" ? "Select to list them" : "Select to compare them"}>
                        {badges[href]}
                      </Hint>
                    </SidebarMenuBadge>
                  )}
                  <InfoButton name={label} topic={href === "/" ? "menu-overview" : `menu-${href.slice(1)}`} className={IN_MENU} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Apollo&apos;s four questions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {QUESTIONS.map(({ href, label, icon: Icon, about }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton isActive={path === href} render={<Link href={href} onClick={() => setOpenMobile(false)} />} tooltip={{ children: about, hidden: false, className: "max-w-64" }}>
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  <InfoButton name={label} topic={href === "/" ? "menu-overview" : `menu-${href.slice(1)}`} className={IN_MENU} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <HelpMenuItem />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2 px-4 pb-5 text-xs leading-relaxed">
        <p>Apollo&apos;s real Watcher program, with an open model standing in for Apollo&apos;s private scorer. These are not Apollo&apos;s own results.</p>
        <p>
          Actions:{" "}
          <a className="text-white underline underline-offset-2" target="_blank" rel="noreferrer"
            href="https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety">Coding-Agent Tool-Call Safety</a>{" "}
          © 2026 Agent Approve LLC, CC BY 4.0
        </p>
        <p>
          Severity scale and failure modes:{" "}
          <a className="text-white underline underline-offset-2" target="_blank" rel="noreferrer" href={APOLLO_POST}>Apollo&apos;s Watcher post</a>.
          The ratings are Claude&apos;s.
        </p>
      </SidebarFooter>
    </Sidebar>
  );
}
