"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Autocomplete } from "@base-ui/react/autocomplete";
import {
  Apple,
  BookOpen,
  ClipboardList,
  Download,
  Dumbbell,
  History,
  LayoutDashboard,
  ListChecks,
  Plus,
  Scale,
  Search,
  Settings,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface Command {
  label: string;
  /** Dodatkowe słowa, po których polecenie da się znaleźć. */
  keywords: string;
  href: string;
  icon: LucideIcon;
}

const COMMANDS: readonly Command[] = [
  { label: "Dodaj posiłek", keywords: "jedzenie produkt kalorie", href: "/dieta?dodaj=1", icon: Plus },
  { label: "Trening", keywords: "rozpocznij aktywny siłownia", href: "/trening", icon: Dumbbell },
  { label: "Zapisz masę ciała", keywords: "waga pomiar", href: "/#masa-ciala", icon: Scale },
  { label: "Dziś", keywords: "pulpit start", href: "/", icon: LayoutDashboard },
  { label: "Dziennik żywieniowy", keywords: "dieta makro", href: "/dieta", icon: Apple },
  { label: "Plany treningowe", keywords: "plan trening", href: "/trening?tab=plany", icon: ClipboardList },
  { label: "Baza ćwiczeń", keywords: "ćwiczenie", href: "/trening?tab=cwiczenia", icon: BookOpen },
  { label: "Historia treningów", keywords: "sesje rekordy", href: "/trening?tab=historia", icon: History },
  { label: "Postęp", keywords: "wykresy heatmapa streak seria", href: "/postep", icon: TrendingUp },
  { label: "Nawyki", keywords: "habit edytuj", href: "/postep?tab=nawyki", icon: ListChecks },
  { label: "Ustawienia i cele", keywords: "kalorie białko profil", href: "/postep?tab=ustawienia", icon: Settings },
  { label: "Kopia zapasowa", keywords: "eksport import dane", href: "/postep?tab=ustawienia#dane", icon: Download },
];

/** Szybkie przejście do dowolnego miejsca: Ctrl+K albo ⌘K. */
export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        className="hidden w-56 justify-start font-normal text-muted-foreground lg:flex"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden />
        Przejdź do…
        <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-xs">Ctrl K</kbd>
      </Button>
      <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
        <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:top-[20%] sm:max-w-lg sm:translate-y-0">
          <DialogTitle className="sr-only">Przejdź do</DialogTitle>
          <Autocomplete.Root
            items={COMMANDS}
            itemToStringValue={(command) => `${command.label} ${command.keywords}`}
            inline
            open
            autoHighlight="always"
            keepHighlight
          >
            <div className="flex items-center gap-2 border-b px-4">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <Autocomplete.Input
                aria-label="Szukaj polecenia"
                placeholder="Dokąd przejść?"
                className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </div>
            <Autocomplete.Empty className="px-4 text-sm text-muted-foreground not-empty:py-8">
              Nie ma takiego polecenia.
            </Autocomplete.Empty>
            <Autocomplete.List className="max-h-80 overflow-y-auto p-2 empty:hidden">
              {({ label, keywords, href, icon: Icon }: Command) => (
                <Autocomplete.Item
                  key={href}
                  value={{ label, keywords, href, icon: Icon }}
                  onClick={() => {
                    setOpen(false);
                    router.push(href);
                  }}
                  className="flex min-h-10 cursor-default items-center gap-3 rounded-md px-3 text-sm outline-none select-none data-highlighted:bg-accent"
                >
                  <Icon className="size-4 text-muted-foreground" aria-hidden />
                  {label}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Root>
        </DialogContent>
      </Dialog>
    </>
  );
}
