"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, Plus, Settings } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CommandMenu } from "./command-menu";
import { isActivePath, NAV_ITEMS, SETTINGS_HREF } from "./nav-items";

export function Header({ todayLabel }: { todayLabel: string }) {
  const pathname = usePathname();
  const title = NAV_ITEMS.find((item) => isActivePath(pathname, item.href))?.title ?? "Pulse";
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background px-4 md:px-6">
      <h1 className="truncate text-base font-semibold">{title}</h1>
      <span className="hidden text-sm whitespace-nowrap text-muted-foreground lg:inline">{todayLabel}</span>
      <div className="ml-auto flex items-center gap-2">
        <CommandMenu />
        {!isActivePath(pathname, "/dieta") && (
          <Link href="/dieta?dodaj=1" className={buttonVariants({ variant: "outline" })}>
            <Plus aria-hidden />
            <span className="hidden sm:inline">Dodaj posiłek</span>
            <span className="sm:hidden">Posiłek</span>
          </Link>
        )}
        {!isActivePath(pathname, "/trening") && (
          <Link href="/trening" className={cn(buttonVariants(), "hidden md:inline-flex")}>
            <Dumbbell aria-hidden />
            Trening
          </Link>
        )}
        <Link
          href={SETTINGS_HREF}
          aria-label="Ustawienia"
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-mr-2 md:hidden")}
        >
          <Settings aria-hidden />
        </Link>
      </div>
    </header>
  );
}
