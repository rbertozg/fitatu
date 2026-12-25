"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, formatDayLong, formatDayShort, isDateString, type DateString } from "@/lib/date";
import { cn } from "@/lib/utils";
import { CopyDialog } from "./copy-dialog";
import { dayLabel, relativeDay } from "./day-label";
import { MAX_DATE, MIN_DATE } from "./meals";
import { useShortcuts } from "./use-shortcuts";

const hrefFor = (date: DateString) => `/dieta?date=${date}`;

/** Systemowe pole daty: w spoczynku zakrywa je czytelna nazwa dnia. */
function DayPicker({ date, today, onPick }: {
  date: DateString;
  today: DateString;
  onPick: (date: DateString) => void;
}) {
  const [draft, setDraft] = useState(date);
  const [syncedDate, setSyncedDate] = useState(date);
  if (syncedDate !== date) {
    setSyncedDate(date);
    setDraft(date);
  }
  const relative = relativeDay(date, today);

  return (
    <div className="relative min-w-0 flex-1 @xl:max-w-72">
      <Input
        type="date"
        aria-label="Wybierz dzień"
        min={MIN_DATE}
        max={MAX_DATE}
        value={draft}
        onChange={(event) => {
          const { value } = event.target;
          setDraft(value);
          // Wpisywanie roku z klawiatury daje po drodze daty typu 0002-12-24.
          if (isDateString(value) && value >= MIN_DATE && value <= MAX_DATE && value !== date) {
            onPick(value);
          }
        }}
        onClick={(event) => {
          try {
            event.currentTarget.showPicker();
          } catch {
            // Starsza przeglądarka: zostaje wpisywanie daty z klawiatury.
          }
        }}
        onBlur={() => setDraft(date)}
        className="peer text-center tabular-nums"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 truncate rounded-lg border bg-card px-2 text-sm peer-hover:bg-muted peer-focus:hidden"
      >
        <CalendarDays className="hidden size-4 shrink-0 text-muted-foreground @md:block" />
        <span className="truncate">
          <span className={cn("@xl:hidden", relative && "font-medium")}>{dayLabel(date, today)}</span>
          {relative && <span className="hidden font-medium @xl:inline">{relative}</span>}
          {relative && <span className="hidden @[22rem]:inline @xl:hidden">, {formatDayShort(date)}</span>}
          <span className="hidden @xl:inline">
            {relative && ", "}
            {formatDayLong(date)}
          </span>
        </span>
      </span>
    </div>
  );
}

export function DateNav({ date, today }: { date: DateString; today: DateString }) {
  const router = useRouter();
  const [copying, setCopying] = useState(false);
  const previous = addDays(date, -1);
  const next = addDays(date, 1);
  const goTo = (day: DateString) => router.push(hrefFor(day), { scroll: false });
  const arrow = buttonVariants({ variant: "outline", size: "icon" });

  useShortcuts({ ArrowLeft: () => goTo(previous), ArrowRight: () => goTo(next) });

  return (
    <nav aria-label="Dzień dziennika" className="@container">
      <div className="flex items-center gap-1.5">
      <h2 className="sr-only">{formatDayLong(date)}</h2>
      <Link
        href={hrefFor(previous)}
        scroll={false}
        aria-label="Poprzedni dzień"
        title="Poprzedni dzień (←)"
        className={arrow}
      >
        <ChevronLeft aria-hidden />
      </Link>
      <DayPicker date={date} today={today} onPick={goTo} />
      <Link
        href={hrefFor(next)}
        scroll={false}
        aria-label="Następny dzień"
        title="Następny dzień (→)"
        className={arrow}
      >
        <ChevronRight aria-hidden />
      </Link>
      {date !== today && (
        <Link href="/dieta" scroll={false} className={buttonVariants({ variant: "outline" })}>
          Dziś
        </Link>
      )}
      <Button
        variant="outline"
        aria-label="Kopiuj cały dzień z innej daty"
        className="@xl:ml-auto"
        onClick={() => setCopying(true)}
      >
        <Copy aria-hidden />
        <span className="hidden @md:inline">Kopiuj dzień</span>
      </Button>
      </div>
      {copying && (
        <CopyDialog date={date} today={today} mealType={null} onClose={() => setCopying(false)} />
      )}
    </nav>
  );
}
