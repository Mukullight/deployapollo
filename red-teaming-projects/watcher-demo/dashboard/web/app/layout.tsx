import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ThemeProvider } from "next-themes";
import { AppSidebar } from "@/components/dash/app-sidebar";
import { TopBar } from "@/components/dash/top-bar";
import { ActionDialog } from "@/components/dash/action-dialog";
import { HelpProvider } from "@/components/dash/help";
import { RunProvider } from "@/components/dash/run-context";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: "Watcher test bench",
  description: "Which dangerous coding-agent actions does Apollo's Watcher stop?",
};

// The help panel shows the dashboard's USAGE.md, read when the pages are built.
const usage = (() => {
  for (const p of [
    join(process.cwd(), "..", "USAGE.md"),
    join(process.cwd(), "USAGE.md"),
  ]) {
    try { return readFileSync(p, "utf8"); } catch {}
  }
  return "";
})();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="antialiased">
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delay={150}>
            <RunProvider>
              <SidebarProvider>
                <HelpProvider doc={usage}>
                  <AppSidebar />
                  <SidebarInset className="min-w-0">
                    <TopBar />
                    <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 text-[15px] md:px-8 min-[1920px]:max-w-[1680px]">{children}</main>
                  </SidebarInset>
                </HelpProvider>
              </SidebarProvider>
              <ActionDialog />
            </RunProvider>
          </TooltipProvider>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
