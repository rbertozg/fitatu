"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Activity, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { isActivePath, NAV_ITEMS, SETTINGS_HREF } from "./nav-items";

const LINK_CLASS =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

export function Sidebar({ status }: { status: ReactNode }) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const inSettings = pathname === "/postep" && tab === "ustawienia";
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <Link
        href="/"
        className="mx-2 flex h-14 items-center gap-2.5 rounded-md px-3 text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Activity className="size-5 text-heat-4" aria-hidden />
        Pulse
      </Link>
      <nav aria-label="Główna nawigacja" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href) && !inSettings;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(LINK_CLASS, active && "bg-sidebar-accent font-medium text-foreground")}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          );
        })}
        <Link
          href={SETTINGS_HREF}
          aria-current={inSettings ? "page" : undefined}
          className={cn(LINK_CLASS, "mt-auto", inSettings && "bg-sidebar-accent font-medium text-foreground")}
        >
          <Settings className="size-4" aria-hidden />
          Ustawienia
        </Link>
      </nav>
      {status}
    </aside>
  );
}

export function BottomNav({ workoutBadge }: { workoutBadge: ReactNode }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Główna nawigacja"
      className="fixed inset-x-0 bottom-0 z-40 grid h-(--bottom-nav) grid-cols-4 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActivePath(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              active && "font-medium text-foreground",
            )}
          >
            <span className="relative">
              <Icon className={cn("size-5", active && "text-heat-4")} aria-hidden />
              {href === "/trening" && workoutBadge}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
