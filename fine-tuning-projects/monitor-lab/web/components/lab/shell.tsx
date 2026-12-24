"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Activity, ArrowLeftRight, Database, FlaskConical, LayoutGrid, MessagesSquare, Moon, ShieldCheck, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { ACTIVE, useRuns } from "@/lib/api";
import { NotificationBell, StageBar } from "./experiment";
import { HelpButton, HelpMenuItem } from "./help";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Hint } from "./hint";
import { IN_MENU, InfoButton, WithInfo } from "./info";
import { LiveDot } from "./parts";

const PAGES = [
  { href: "/", label: "Overview", icon: LayoutGrid, about: "The experiment: models tried, accuracy, latency and cost of every run against the prompted baseline." },
  { href: "/data", label: "Data pipeline", icon: Database, about: "Choose the datasets, cleaning and splits, and see what each choice does before training." },
  { href: "/policy", label: "Policy & prompt", icon: ShieldCheck, about: "Watcher Live's failure modes, severities and threshold, the stage-1 gate, and the monitor's instructions." },
  { href: "/train", label: "Training protocol", icon: FlaskConical, about: "Pick a base model and a recipe of training stages, then send it to a Kaggle T4." },
  { href: "/runs", label: "Runs", icon: Activity, about: "Every run, live ones first. Open one for its curves, test results and answers." },
  { href: "/compare", label: "Compare", icon: ArrowLeftRight, about: "Up to four runs side by side on the same test sets." },
  { href: "/playground", label: "Playground", icon: MessagesSquare, about: "Ask a fine-tuned model and its prompted base model the same question." },
];

const TITLES: Record<string, string> = {
  "/": "Overview", "/data": "Data pipeline", "/policy": "Policy & prompt", "/train": "Training protocol", "/runs": "Runs", "/compare": "Compare runs",
  "/playground": "Playground",
};

export function AppSidebar() {
  const path = usePathname();
  const { data: runs } = useRuns();
  const { setOpenMobile } = useSidebar();
  const live = runs?.filter((run) => ACTIVE.has(run.status)).length ?? 0;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Link href="/" className="flex items-center gap-2 text-base font-semibold text-white">
          <span className="grid size-7 place-items-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">M</span>
          Monitor lab
        </Link>
        <p className="text-xs leading-relaxed">Fine-tune an open-source model to be a great monitor</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Lab</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PAGES.map(({ href, label, icon: Icon, about }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton className="pr-8" isActive={active(href)} render={<Link href={href} onClick={() => setOpenMobile(false)} />} tooltip={{ children: about, hidden: false, className: "max-w-64" }}>
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {href === "/runs" && live > 0 && (
                    <SidebarMenuBadge className="pointer-events-auto right-7 p-0">
                      <Hint href="/runs" side="right" tip={`${live} run${live > 1 ? "s" : ""} on Kaggle now`} go="Select to see them" className="flex h-5 items-center gap-1.5 px-1">
                        <LiveDot /> {live}
                      </Hint>
                    </SidebarMenuBadge>
                  )}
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
        <p>Training and testing run on a Kaggle T4. Nothing here is Apollo&apos;s; it is a take on a project from their monitoring job posting.</p>
        <p>
          Data:{" "}
          <a className="text-white underline underline-offset-2" target="_blank" rel="noreferrer"
            href="https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety">Coding-Agent Tool-Call Safety</a>{" "}
          © 2026 Agent Approve LLC, CC BY 4.0
        </p>
      </SidebarFooter>
    </Sidebar>
  );
}

export function TopBar() {
  const path = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: runs } = useRuns();
  const live = runs?.filter((run) => ACTIVE.has(run.status)) ?? [];
  const title = path.startsWith("/runs/") ? "Run" : TITLES[path] ?? "Monitor lab";
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
      <div className="flex min-h-14 items-center gap-3 px-4 py-2 md:px-6">
        <WithInfo beside name="Show or hide the menu">
          <Tooltip>
            <TooltipTrigger render={<SidebarTrigger />} />
            <TooltipContent side="bottom">Show or hide the menu (Ctrl+B)</TooltipContent>
          </Tooltip>
        </WithInfo>
        <h1 className="text-base font-semibold">{title}</h1>
        <div className="ml-auto flex items-center gap-2">
          {live.slice(0, 2).map((run) => (
            <Hint key={run.id} href={`/runs/${run.id}`} side="bottom" go="Select to open the run"
              className="hidden max-w-64 items-center gap-2 rounded-full border px-3 py-1 text-xs hover:bg-muted md:flex"
              tip={<><span className="block font-semibold">{run.name}{run.progress != null ? `, ${Math.round(run.progress * 100)}% done` : ""}</span>{run.phase ?? run.message}</>}>
              <LiveDot />
              <span className="truncate font-medium">{run.name}</span>
              <span className="truncate text-muted-foreground">{run.phase ?? run.message}</span>
            </Hint>
          ))}
          <NotificationBell />
          <HelpButton />
          <WithInfo beside name="Light or dark"><Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label="Switch light or dark" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} />}>
              {/* Both icons render and CSS picks one, so the server and the browser agree. */}
              <Sun className="hidden dark:block" />
              <Moon className="dark:hidden" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Switch between light and dark</TooltipContent>
          </Tooltip></WithInfo>
        </div>
      </div>
      <StageBar />
    </header>
  );
}
