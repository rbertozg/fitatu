import { Apple, Dumbbell, LayoutDashboard, TrendingUp, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  title: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dziś", title: "Dziś", icon: LayoutDashboard },
  { href: "/dieta", label: "Dieta", title: "Dziennik żywieniowy", icon: Apple },
  { href: "/trening", label: "Trening", title: "Trening", icon: Dumbbell },
  { href: "/postep", label: "Postęp", title: "Postęp i nawyki", icon: TrendingUp },
];

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export const SETTINGS_HREF = "/postep?tab=ustawienia";
