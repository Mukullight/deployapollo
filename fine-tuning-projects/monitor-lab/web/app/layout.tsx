import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ThemeProvider } from "next-themes";
import { HelpProvider } from "@/components/lab/help";
import { AppSidebar, TopBar } from "@/components/lab/shell";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monitor lab",
  description: "Fine-tune small open models to be coding-agent monitors, and compare them with prompted ones",
};

// The help panel shows Monitor lab's USAGE.md, read when the pages are built.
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
                  <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 text-[15px] md:px-8 min-[1920px]:max-w-[1680px]">{children}</main>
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
