import Link from "next/link";
import { cn } from "@/lib/utils";

export interface PageTab<Id extends string> {
  id: Id;
  label: string;
  /** Krótsza etykieta na telefon, żeby wszystkie zakładki były widoczne naraz. */
  shortLabel?: string;
  href: string;
}

/** Zakładki w adresie URL: działają z przyciskiem „wstecz” i można je dodać do zakładek. */
export function PageTabs<Id extends string>({ label, tabs, active, className }: {
  label: string;
  tabs: readonly PageTab<Id>[];
  active: Id;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("border-b", className)}>
      <ul className="-mb-px flex sm:gap-1">
        {tabs.map((tab) => (
          <li key={tab.id} className="min-w-0 flex-1 sm:flex-none">
            <Link
              href={tab.href}
              aria-current={tab.id === active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center rounded-t-md border-b-2 px-2 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-3 pointer-fine:min-h-10",
                tab.id === active
                  ? "border-chart-3 font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.shortLabel ? (
                <>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </>
              ) : (
                tab.label
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
