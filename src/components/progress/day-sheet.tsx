"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Dumbbell, Moon, X } from "lucide-react";
import { MacroBar } from "@/components/shared/macro-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { addDays, diffDays, formatDayLong, type DateString } from "@/lib/date";
import type { HabitMeta, ProgressDay } from "@/lib/progress-queries";
import { DayHabits } from "./day-habits";
import { DayWeight } from "./day-weight";

function describeDistance(date: DateString, today: DateString): string {
  const days = diffDays(date, today);
  if (days === 0) return "Dziś";
  return days === 1 ? "Wczoraj" : `${days} dni temu`;
}

function DayDiet({ day }: { day: ProgressDay }) {
  const { goals } = day;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">Dieta</h3>
        <Link
          href={`/dieta?date=${day.date}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Otwórz dziennik
        </Link>
      </div>
      {day.kcal > 0 ? (
        <>
          <MacroBar kind="kcal" label="Kalorie" value={day.kcal} target={goals.dailyKcalTarget} unit="kcal" />
          <MacroBar kind="protein" label="Białko" value={day.proteinG} target={goals.proteinTargetG} />
          <MacroBar kind="carbs" label="Węglowodany" value={day.carbsG} target={goals.carbsTargetG} />
          <MacroBar kind="fat" label="Tłuszcz" value={day.fatG} target={goals.fatTargetG} />
        </>
      ) : (
        <p className="text-muted-foreground">Brak wpisów w dzienniku z tego dnia.</p>
      )}
    </section>
  );
}

function DayTraining({ day }: { day: ProgressDay }) {
  return (
    <section className="flex flex-wrap items-center gap-2">
      <h3 className="mr-auto font-medium">Trening</h3>
      {day.hasWorkout && (
        <Badge variant="secondary">
          <Dumbbell aria-hidden />
          Trening ukończony
        </Badge>
      )}
      {day.isRestDay && (
        <Badge variant="secondary">
          <Moon aria-hidden />
          Dzień regeneracji
        </Badge>
      )}
      {!day.hasWorkout && !day.isRestDay && <span className="text-muted-foreground">brak treningu</span>}
    </section>
  );
}

/** Podsumowanie i edycja wsteczna dnia wybranego na heatmapie. */
export function DaySheet({
  open,
  day,
  habits,
  weightKg,
  firstDate,
  lastDate,
  onDateChange,
  onClose,
}: {
  open: boolean;
  day: ProgressDay | undefined;
  habits: readonly HabitMeta[];
  weightKg: number | null;
  firstDate: DateString;
  /** Dziś. */
  lastDate: DateString;
  onDateChange: (date: DateString) => void;
  onClose: () => void;
}) {
  if (!day) return null;
  return (
    <Sheet
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        const target = details.event.target;
        // „Cofnij” w toaście leży poza arkuszem, ale nie powinno go zamykać.
        if (target instanceof Element && target.closest("[data-sonner-toaster]")) {
          details.cancel();
          return;
        }
        onClose();
      }}
    >
      <SheetContent showCloseButton={false} className="overflow-y-auto overscroll-contain">
        <SheetHeader className="sticky top-0 z-10 border-b bg-popover">
          <div className="flex items-start gap-1">
            <div className="mr-auto min-w-0">
              <SheetTitle>{formatDayLong(day.date)}</SheetTitle>
              <SheetDescription className="tabular-nums">{describeDistance(day.date, lastDate)}</SheetDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Poprzedni dzień"
              disabled={day.date <= firstDate}
              onClick={() => onDateChange(addDays(day.date, -1))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Następny dzień"
              disabled={day.date >= lastDate}
              onClick={() => onDateChange(addDays(day.date, 1))}
            >
              <ChevronRight aria-hidden />
            </Button>
            <SheetClose render={<Button variant="ghost" size="icon" aria-label="Zamknij" />}>
              <X aria-hidden />
            </SheetClose>
          </div>
        </SheetHeader>
        <div key={day.date} className="space-y-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <DayHabits day={day} habits={habits} />
          <DayWeight date={day.date} weightKg={weightKg} />
          <DayTraining day={day} />
          <DayDiet day={day} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
