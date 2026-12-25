"use client";

import { useOptimistic } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { MealType } from "@/db/schema";
import type { Goals } from "@/lib/daily-summary";
import type { DateString } from "@/lib/date";
import { sumMacros } from "@/lib/fitness";
import { formatNumber } from "@/lib/format";
import type { DiaryData, DiaryEntry } from "@/lib/nutrition-queries";
import { DateNav } from "./date-nav";
import { dayLabel } from "./day-label";
import { DaySummary } from "./day-summary";
import { MealSection } from "./meal-section";
import { MEALS } from "./meals";
import { QuickAdd } from "./quick-add";
import { useDialogFocus } from "./use-dialog-focus";
import { useQuickAdd } from "./use-quick-add";

type EntryChange = { type: "add"; entry: DiaryEntry } | { type: "hide"; id: string };

export function DiaryView({
  date, today, defaultMeal, goals, data,
}: {
  date: DateString;
  today: DateString;
  defaultMeal: MealType;
  /** Cele obowiązujące w dniu `date`. */
  goals: Goals;
  data: DiaryData;
}) {
  const quickAdd = useQuickAdd(defaultMeal);
  const sheetFocus = useDialogFocus(quickAdd.searchRef);
  const [entries, changeEntries] = useOptimistic(
    data.entries,
    (current, change: EntryChange): DiaryEntry[] =>
      change.type === "add"
        ? [...current, change.entry]
        : current.filter((entry) => entry.id !== change.id),
  );
  const totals = sumMacros(entries);

  const panel = (
    <QuickAdd
      data={data}
      target={{
        date,
        mealType: quickAdd.mealType,
        showEntry: (entry) => changeEntries({ type: "add", entry }),
      }}
      onMealTypeChange={quickAdd.setMealType}
      searchRef={quickAdd.searchRef}
      focusSearchAfterAdd={quickAdd.isDesktop === true}
      onDone={quickAdd.sheetOpen ? quickAdd.close : undefined}
    />
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-6">
      {/* Dolny odstęp, żeby pływający przycisk nie zasłaniał ostatniego wpisu. */}
      <div className="space-y-4 max-lg:pb-16">
        <DateNav date={date} today={today} />
        <DaySummary totals={totals} goals={goals} planned={date > today} />
        {MEALS.map(({ type }) => (
          <MealSection
            key={type}
            date={date}
            today={today}
            mealType={type}
            entries={entries.filter((entry) => entry.mealType === type)}
            onAdd={() => quickAdd.open(type)}
            onHide={(id) => changeEntries({ type: "hide", id })}
          />
        ))}
      </div>

      {/* Zawsze istnieje najwyżej jeden panel: stały na desktopie albo w arkuszu. */}
      {quickAdd.isDesktop !== false && (
        <aside
          aria-label="Szybkie dodawanie"
          className="sticky top-20 hidden max-h-[calc(100dvh-6.5rem)] flex-col gap-3 rounded-xl border bg-card p-4 text-sm lg:flex"
        >
          {panel}
        </aside>
      )}

      <Button
        size="lg"
        data-floating-action
        className="fixed right-4 bottom-[calc(var(--bottom-nav)+1rem)] z-30 px-5 shadow-lg shadow-black/50 lg:hidden"
        onClick={() => quickAdd.open()}
      >
        <Plus aria-hidden />
        Dodaj
      </Button>
      <Sheet open={quickAdd.sheetOpen} onOpenChange={(open) => !open && quickAdd.close()}>
        <SheetContent
          {...sheetFocus}
          side="bottom"
          className="mx-auto max-w-2xl gap-3 px-4 pt-3 outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-t-2xl after:bg-black/50 after:opacity-0 data-nested-dialog-open:after:opacity-100 data-[side=bottom]:h-[92dvh]"
        >
          <div className="pr-10">
            <SheetTitle>Dodaj do dziennika</SheetTitle>
            <SheetDescription className="tabular-nums">
              {dayLabel(date, today)}: {formatNumber(totals.kcal)} z{" "}
              {formatNumber(goals.dailyKcalTarget)} kcal
            </SheetDescription>
          </div>
          {quickAdd.sheetOpen && panel}
        </SheetContent>
      </Sheet>
    </div>
  );
}
