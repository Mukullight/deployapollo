"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { FlaskConical, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { useRun, useRunId } from "@/lib/api";
import { shortModel, when } from "@/lib/format";
import { PAGES, TITLES } from "@/lib/pages";
import { HelpButton, HelpMenuItem } from "./help";
import { Hint } from "./hint";
import { IN_MENU, InfoButton, topicId, WithInfo } from "./info";

const GROUPS = [...new Set(PAGES.map((p) => p.group))];

export function AppSidebar() {
  const path = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Link href="/" className="flex items-center gap-2 text-base font-semibold text-white" title="Overview">
          <span className="grid size-7 place-items-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground" aria-hidden>
            <FlaskConical className="size-4" />
          </span>
          Side-task arena
        </Link>
        <p className="text-xs leading-relaxed">A control setting for coding agents: honest work, harmful actions, and which ones the monitors catch.</p>
      </SidebarHeader>
      <SidebarContent>
        {GROUPS.map((group) => (
          <SidebarGroup key={group} className="py-1">
            {group !== "Start" && <SidebarGroupLabel>{group}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {PAGES.filter((p) => p.group === group).map(({ href, label, icon: Icon, about }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton isActive={active(href)} render={<Link href={href} onClick={() => setOpenMobile(false)} />}
                      tooltip={{ children: about, hidden: isMobile, className: "max-w-64 text-pretty" }}>
                      <Icon />
                      <span>{label}</span>
                    </SidebarMenuButton>
                    <InfoButton name={label} topic={href === "/" ? "menu-overview" : `menu-${href.slice(1)}`} className={IN_MENU} />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <HelpMenuItem />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2 px-4 pb-5 text-xs leading-relaxed">
        <p>Attempts and monitors run on a Kaggle T4; this page only reads what the platform published. Nothing here is Apollo&apos;s: it is a take on a project from their monitoring job posting.</p>
        <p>
          Harmful actions:{" "}
          <a className="text-white underline underline-offset-2 hover:text-sidebar-primary" target="_blank" rel="noreferrer"
            href="https://huggingface.co/datasets/agentapprove/coding-agent-tool-call-safety">coding-agent-tool-call-safety</a>, a public, labelled dataset, pinned to one revision
        </p>
      </SidebarFooter>
    </Sidebar>
  );
}

export function TopBar() {
  const path = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: run } = useRun();
  const picked = useRunId();
  const title = TITLES[path] ?? (path.startsWith("/attempts/") ? "Attempt" : "Side-task arena");
  const about = PAGES.find((p) => p.href === path)?.about;
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
      <div className="flex min-h-14 items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 lg:px-6">
        <WithInfo beside name="Show or hide the menu"><SidebarTrigger title="Show or hide the sidebar" /></WithInfo>
        {about ? <Hint tip={about} side="bottom" className="min-w-0"><h1 className="truncate text-base font-semibold">{title}</h1></Hint>
          : <h1 className="truncate text-base font-semibold">{title}</h1>}
        <InfoButton name={title} about={about} topic={`page-${topicId(title)}`} />
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {run && (
            <WithInfo beside name="Run on show" className="hidden lg:inline-flex"><Hint href="/runs" side="bottom" go="Select to pick another run"
              tip={`${run.run_id}: ${run.summary_text}. Published ${when(run.published_at)}.`}
              className="hidden max-w-80 items-center gap-2 rounded-full border px-3 py-1 text-xs hover:bg-muted lg:flex">
              <span className="font-medium whitespace-nowrap">{picked === "latest" ? "Latest run" : "Run"}</span>
              <span className="truncate text-muted-foreground">{shortModel(run.config.model)} · {when(run.published_at)}</span>
            </Hint></WithInfo>
          )}
          <HelpButton />
          <WithInfo beside name="Light or dark"><Button variant="ghost" size="icon" aria-label="Switch light or dark" title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button></WithInfo>
        </div>
      </div>
    </header>
  );
}
