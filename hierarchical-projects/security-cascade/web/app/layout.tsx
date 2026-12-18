import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ThemeProvider } from "next-themes";
import { HelpProvider } from "@/components/cascade/help";
import { AppSidebar, TopBar } from "@/components/cascade/shell";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: "Security cascade",
  description: "Hierarchical monitoring for the security vulnerabilities coding agents introduce",
};

// The help panel shows the cascade's USAGE.md, read when the pages are built.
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
            <SidebarProvider>
              <HelpProvider doc={usage}>
                <AppSidebar />
                <SidebarInset className="min-w-0">
                  <TopBar />
                  <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 text-[15px] md:px-8">{children}</main>
                </SidebarInset>
              </HelpProvider>
            </SidebarProvider>
          </TooltipProvider>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
