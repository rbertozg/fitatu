"use client";

import { useOptimistic } from "react";
import Link from "next/link";
import { Check, ListChecks } from "lucide-react";
import { setHabitValue } from "@/actions/habits";
import { HabitIcon } from "@/components/habits/habit-icon";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import type { HabitStatus } from "@/lib/daily-summary";
import type { LatestWeight } from "@/lib/dashboard-queries";
import type { DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HabitStepper } from "./habit-stepper";
import { WeightRow } from "./weight-row";

const ROW = "flex min-h-13 w-full items-center gap-3 py-1 text-sm";

/** Pusta ramka tylko tam, gdzie da się kliknąć; wynik liczony sam nie udaje pola wyboru. */
function DoneMark({ done, clickable = false }: { done: boolean; clickable?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-md border border-transparent",
        done ? "border-heat-3 bg-heat-3 text-background" : clickable && "border-input",
      )}
    >
      {done && <Check className="size-4" strokeWidth={3} aria-hidden />}
    </span>
  );
}

function hintFor(habit: HabitStatus): string | null {
  if (habit.skipped) return "pominięty na dziś";
  const progress = `${formatNumber(habit.value)} z ${formatNumber(habit.targetValue)} ${habit.unit ?? ""}`;
  switch (habit.type) {
    case "auto_kcal":
    case "auto_protein":
      return `${progress}, z dziennika`;
    case "auto_workout":
      return "trening lub dzień regeneracji";
    case "number":
      return `cel: ${formatNumber(habit.targetValue, 2)} ${habit.unit ?? ""}`;
    default:
      return null;
  }
}

function HabitLabel({ habit }: { habit: HabitStatus }) {
  const hint = hintFor(habit);
  return (
    <>
      <HabitIcon name={habit.icon} className="size-4 shrink-0 text-muted-foreground max-[359px]:hidden" />
      <span className={cn("min-w-0 flex-1 text-left leading-snug", habit.skipped && "text-muted-foreground")}>
        <span className="line-clamp-2 break-words hyphens-auto">{habit.name}</span>
        {hint && <span className="block text-xs text-muted-foreground tabular-nums">{hint}</span>}
      </span>
    </>
  );
}

function HabitRow({ habit, onSave }: {
  habit: HabitStatus;
  onSave: (value: number, onError?: () => void) => void;
}) {
  if (habit.type === "boolean") {
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={habit.completed}
        onClick={() => onSave(habit.completed ? 0 : 1)}
        className={cn(ROW, "rounded-md outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring")}
      >
        <HabitLabel habit={habit} />
        <DoneMark done={habit.completed} clickable />
      </button>
    );
  }
  return (
    <div className={ROW}>
      <HabitLabel habit={habit} />
      {habit.type === "number" && (
        <HabitStepper name={habit.name} value={habit.value} target={habit.targetValue} onSave={onSave} />
      )}
      <DoneMark done={habit.completed} />
      <span className="sr-only">{habit.completed ? "zaliczony" : "niezaliczony"}</span>
    </div>
  );
}

export function HabitsCard({ date, habits, latestWeight }: {
  date: DateString;
  habits: readonly HabitStatus[];
  latestWeight: LatestWeight | null;
}) {
  const { run } = useAction();
  const [items, applyValue] = useOptimistic(
    habits,
    (current, change: { habitId: string; value: number }) =>
      current.map((habit) => {
        if (habit.habitId !== change.habitId) return habit;
        const completed = change.value >= habit.targetValue;
        const progress = completed ? 1 : change.value / habit.targetValue;
        return { ...habit, value: change.value, completed, progress, skipped: false };
      }),
  );

  const save = (habitId: string, value: number, onError?: () => void) =>
    run(
      () => {
        applyValue({ habitId, value });
        return setHabitValue({ habitId, date, value });
      },
      { onError },
    );

  const counted = items.filter((habit) => !habit.skipped);
  const done = counted.filter((habit) => habit.completed).length;

  return (
    <section aria-labelledby="habits-title" className="flex min-w-0 flex-col rounded-xl border bg-card p-4">
      <div className="mb-1 flex min-h-8 items-center justify-between gap-2">
        <h2 id="habits-title" className="font-semibold">
          Codzienne nawyki{" "}
          {counted.length > 0 && (
            <span className="ml-1 text-sm font-normal text-muted-foreground tabular-nums">
              {done}/{counted.length}
            </span>
          )}
        </h2>
        {items.length > 0 && (
          <Link
            href={`/postep?date=${date}`}
            className={buttonVariants({ variant: "ghost", size: "sm", className: "-mr-2 text-muted-foreground" })}
          >
            Pomiń lub popraw
          </Link>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Na dziś nie ma nawyków"
          description="Dodaj to, czego chcesz pilnować: wodę, sen, kroki albo suplementy."
        >
          <Link href="/postep?tab=nawyki" className={buttonVariants({ variant: "outline" })}>
            Dodaj nawyk
          </Link>
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {items.map((habit) => (
            <li key={habit.habitId}>
              <HabitRow habit={habit} onSave={(value, onError) => save(habit.habitId, value, onError)} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto border-t">
        <WeightRow today={date} latest={latestWeight} />
      </div>
    </section>
  );
}
