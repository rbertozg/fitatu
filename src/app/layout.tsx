import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { AppLifecycle } from "@/components/layout/app-lifecycle";
import { Header } from "@/components/layout/header";
import { ActiveWorkoutDot, SidebarStatus } from "@/components/layout/shell-status";
import { BottomNav, Sidebar } from "@/components/layout/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { formatDayLong, todayString } from "@/lib/date";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Pulse", template: "%s · Pulse" },
  description: "Dieta, trening i nawyki w jednym miejscu",
  applicationName: "Pulse",
  appleWebApp: { capable: true, title: "Pulse", statusBarStyle: "black" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d1117",
  colorScheme: "dark",
  viewportFit: "cover",
  // Klawiatura ekranowa zmniejsza układ, więc przyklejone paski zostają widoczne.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className="dark antialiased">
      <body>
        <a
          href="#tresc"
          className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
        >
          Przejdź do treści
        </a>
        <TooltipProvider>
          <div className="flex min-h-dvh">
            {/* Bez Suspense: pasek doszedłby później i odsunął treść. */}
            <Sidebar
              status={
                <Suspense>
                  <SidebarStatus />
                </Suspense>
              }
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header todayLabel={formatDayLong(todayString())} />
              <main
                id="tresc"
                tabIndex={-1}
                className="mx-auto w-full max-w-[1680px] flex-1 p-4 pb-[calc(var(--bottom-nav)+1.5rem)] outline-none md:p-6"
              >
                {children}
              </main>
            </div>
          </div>
          <BottomNav
            workoutBadge={
              <Suspense>
                <ActiveWorkoutDot />
              </Suspense>
            }
          />
        </TooltipProvider>
        <Toaster
          position="bottom-right"
          containerAriaLabel="Powiadomienia"
          offset={{ right: "1.5rem", bottom: "calc(var(--bottom-cover) + 1.5rem)" }}
          mobileOffset={{ bottom: "calc(var(--bottom-cover) + 0.75rem)" }}
        />
        <AppLifecycle />
      </body>
    </html>
  );
}
