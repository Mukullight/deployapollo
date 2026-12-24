"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Moon, Sun, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { ACTIVE, useRuns } from "@/lib/api";
import { PAGES, TITLES } from "@/lib/pages";
import { HelpButton, HelpMenuItem } from "./help";
import { Hint } from "./hint";
import { CommandPalette } from "./palette";
import { IN_MENU, InfoButton, WithInfo } from "./info";
import { LiveDot } from "./parts";

const GROUPS = [...new Set(PAGES.map((p) => p.group))];

export function AppSidebar() {
  const path = usePathname();
  const { data: runs } = useRuns();
  const { isMobile, setOpenMobile } = useSidebar();
  const live = runs?.filter((run) => ACTIVE.has(run.status)).length ?? 0;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Link href="/" className="flex items-center gap-2 text-base font-semibold text-white" title="Overview">
          <span className="grid size-7 place-items-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground" aria-hidden>
            <Workflow className="size-4" />
          </span>
          Security cascade
        </Link>
        <p className="text-xs leading-relaxed">Hierarchical monitors for the security holes coding agents write.</p>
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
                    {href === "/runs" && live > 0 && (
                      <SidebarMenuBadge title={`${live} running on Kaggle`} className="right-7 gap-1.5">
                        <LiveDot /> {live}
                      </SidebarMenuBadge>
                    )}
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
        <p>Tier 1 runs here; tiers 2 and 3 run on a Kaggle T4. Nothing here is Apollo&apos;s; it is a take on a project from their monitoring job posting.</p>
        <p>
          Data:{" "}
          <a className="text-white underline underline-offset-2 hover:text-sidebar-primary" target="_blank" rel="noreferrer" title="Apache-2.0; exploit-verified labels"
            href="https://huggingface.co/datasets/CyberNative/Code_Vulnerability_Security_DPO_v2">CyberNative v2</a> (Apache-2.0) and{" "}
          <a className="text-white underline underline-offset-2 hover:text-sidebar-primary" target="_blank" rel="noreferrer" title="CC BY-NC-SA 4.0; labels from the generating model"
            href="https://huggingface.co/datasets/scthornton/securecode">SecureCode</a> (CC BY-NC-SA 4.0)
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
  const title = TITLES[path] ?? (path.startsWith("/runs/") ? "Run" : "Security cascade");
  const about = PAGES.find((p) => p.href === path)?.about;
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
      <div className="flex min-h-14 items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 lg:px-6">
        <WithInfo beside name="Show or hide the menu"><SidebarTrigger title="Show or hide the sidebar" /></WithInfo>
        {about ? <Hint tip={about} side="bottom" className="min-w-0"><h1 className="truncate text-base font-semibold">{title}</h1></Hint>
          : <h1 className="truncate text-base font-semibold">{title}</h1>}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {live.slice(0, 1).map((run) => (
            <Hint key={run.id} href={`/runs/${run.id}`} go="Select to follow it" side="bottom"
              tip={`${run.name} is ${run.status} on Kaggle: ${run.phase ?? run.message}`}
              className="hidden max-w-72 items-center gap-2 rounded-full border px-3 py-1 text-xs hover:bg-muted xl:flex">
              <LiveDot />
              <span className="truncate font-medium">{run.name}</span>
              <span className="truncate text-muted-foreground">{run.phase ?? run.message}</span>
            </Hint>
          ))}
          <CommandPalette />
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
