"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Flame, ListChecks, Percent, Trophy, type LucideIcon } from "lucide-react";
import { ContributionHeatmap, type HeatmapDay } from "@/components/charts/contribution-heatmap";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DateString } from "@/lib/date";
import { formatNumber, plural } from "@/lib/format";
import type { HabitMeta, ProgressDay, YearProgress } from "@/lib/progress-queries";
import { DaySheet } from "./day-sheet";
import { describeDay, describeHabitDay } from "./describe-day";
import { RECENT_DAYS } from "./period-stats";

const ALL = "all";

function toHeatmapDay(day: ProgressDay, habits: readonly HabitMeta[], habitIndex: number): HeatmapDay {
  if (habitIndex === -1) {
    return {
      date: day.date,
      level: day.level,
      detail: describeDay(day),
      skipped: day.habits.length > 0 && day.activeCount === 0,
    };
  }
  const state = day.habits.find((item) => item.index === habitIndex);
  return {
    date: day.date,
    level: state?.level ?? 0,
    detail: describeHabitDay(habits[habitIndex], state, day),
    skipped: state?.skipped,
  };
}

function Figure({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="size-4 text-muted-foreground" aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const formatDays = (count: number) => `${formatNumber(count)} ${plural(count, "dzień", "dni", "dni")}`;

export function HeatmapSection({
  progress,
  today,
  initialDate,
}: {
  progress: YearProgress;
  today: DateString;
  initialDate: DateString | null;
}) {
  const { days, habits, streaks, weights } = progress;
  const [habitId, setHabitId] = useState(ALL);
  const [date, setDate] = useState<DateString>(initialDate ?? today);
  const [open, setOpen] = useState(initialDate !== null);

  // -1 także wtedy, gdy wybrany nawyk właśnie usunięto.
  const habitIndex = habits.findIndex((habit) => habit.id === habitId);
  const selected = habitIndex === -1 ? null : habits[habitIndex];
  const heatmapDays = useMemo(
    () => days.map((day) => toHeatmapDay(day, habits, habitIndex)),
    [days, habits, habitIndex],
  );
  const { current, longest } = selected?.stats ?? streaks;

  const options = [
    { value: ALL, label: "Wszystkie nawyki" },
    ...habits.map((habit) => ({
      value: habit.id,
      label: habit.archived ? `${habit.name} (archiwum)` : habit.name,
    })),
  ];

  function selectDate(next: DateString) {
    setDate(next);
    setOpen(true);
  }

  return (
    <section className="min-w-0 rounded-xl border bg-card p-4" aria-labelledby="heatmap-title">
      <h2 id="heatmap-title" className="font-semibold">
        Nawyki z ostatniego roku
      </h2>
      {habits.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Nie masz jeszcze nawyków"
          description="Dodaj pierwszy, np. wodę, kroki albo sen. Każdy wykonany dzień zapełni pole w kalendarzu."
        >
          <Link href="/postep?tab=nawyki" className={buttonVariants()}>
            Dodaj nawyk
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="mt-2 mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <Figure icon={Flame} label="Seria" value={formatDays(current)} />
              <Figure icon={Trophy} label="Najlepsza" value={formatDays(longest)} />
              {selected && selected.stats.recentDue > 0 && (
                <Figure
                  icon={Percent}
                  label={`Z ${RECENT_DAYS} dni`}
                  value={`${selected.stats.recentDone} z ${selected.stats.recentDue}`}
                />
              )}
            </dl>
            <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
              <Select
                items={options}
                value={selected?.id ?? ALL}
                onValueChange={(value) => setHabitId(value ?? ALL)}
              >
                <SelectTrigger aria-label="Nawyk w kalendarzu" className="min-w-0 flex-1 sm:w-56 sm:flex-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => selectDate(today)}>
                Uzupełnij dziś
              </Button>
            </div>
          </div>

          <ContributionHeatmap
            days={heatmapDays}
            selectedDate={open ? date : null}
            onSelect={selectDate}
            ariaLabel={
              selected ? `Kalendarz nawyku ${selected.name}` : "Kalendarz wszystkich nawyków"
            }
          />

          <p className="mt-3 text-xs text-muted-foreground">
            Wybierz dzień, aby zobaczyć szczegóły albo go uzupełnić.{" "}
            {selected
              ? "Seria to kolejne zaliczone dni, w które nawyk przypadał."
              : "Do serii liczy się dzień z co najmniej 67% wykonanych nawyków."}{" "}
            Dni pominięte i trwający dzień jej nie przerywają.
          </p>
        </>
      )}

      <DaySheet
        open={open}
        day={days.find((day) => day.date === date)}
        habits={habits}
        weightKg={weights.find((entry) => entry.date === date)?.weightKg ?? null}
        firstDate={days[0].date}
        lastDate={days[days.length - 1].date}
        onDateChange={setDate}
        onClose={() => setOpen(false)}
      />
    </section>
  );
}
