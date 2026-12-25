"use client";

import { useOptimistic, useState } from "react";
import { Check, Minus, Plus, SkipForward, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { setHabitSkipped, setHabitsSkipped, setHabitValue } from "@/actions/habits";
import { HabitIcon } from "@/components/habits/habit-icon";
import { habitStep } from "@/components/habits/habit-types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/action-result";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { DayHabit, HabitMeta, ProgressDay } from "@/lib/progress-queries";
import { cn } from "@/lib/utils";
import { PROTEIN_MIN_RATIO } from "./period-stats";

/** Druga linia wiersza: cel albo to, z czego nawyk policzył się sam. */
function describe(habit: HabitMeta, day: ProgressDay): string | null {
  const { goals } = day;
  switch (habit.type) {
    case "auto_kcal":
      return `Liczy się samo: ${formatNumber(day.kcal)} z ${formatNumber(goals.dailyKcalTarget)} kcal (±${formatNumber(goals.kcalTolerance)})`;
    case "auto_protein":
      return `Liczy się samo: ${formatNumber(day.proteinG)} g, zalicza od ${formatNumber(goals.proteinTargetG * PROTEIN_MIN_RATIO)} g`;
    case "auto_workout":
      if (day.hasWorkout) return "Liczy się samo: trening ukończony";
      return day.isRestDay ? "Liczy się samo: dzień regeneracji" : "Liczy się samo: brak treningu";
    case "number":
      return `Cel: ${formatNumber(habit.targetValue, 2)}${habit.unit ? ` ${habit.unit}` : ""}`;
    default:
      return null;
  }
}

/** Wynik, którego się nie klika; bez pustej ramki, żeby nie udawał pola wyboru. */
function DoneMark({ done }: { done: boolean }) {
  return (
    <span className="grid size-4 shrink-0 place-items-center text-heat-4 pointer-coarse:size-6">
      {done && <Check className="size-4 pointer-coarse:size-5" strokeWidth={3} aria-hidden />}
      <span className="sr-only">{done ? "zaliczony" : "niezaliczony"}</span>
    </span>
  );
}

/** Wpisana liczba zapisuje się po Enterze lub wyjściu z pola; po błędzie zostaje w polu. */
function NumberControl({
  habit,
  value,
  save,
}: {
  habit: HabitMeta;
  value: number;
  save: (value: number) => Promise<ActionResult>;
}) {
  const { pending, run } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const step = habitStep(habit.targetValue);

  function stepBy(amount: number) {
    setDraft(null);
    run(() => save(Math.max(0, Number((value + amount).toFixed(2)))));
  }

  function commit() {
    if (draft === null || pending) return;
    const next = draft.trim() === "" ? 0 : parseDecimal(draft);
    if (next === null || next < 0) {
      toast.error("Podaj liczbę od zera wzwyż, np. 2,5.");
      return;
    }
    if (next === value) setDraft(null);
    else run(() => save(next), { onSuccess: () => setDraft(null) });
  }

  return (
    <form
      className="flex items-center gap-2 pl-7"
      onSubmit={(event) => {
        event.preventDefault();
        commit();
      }}
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Zmniejsz o ${formatNumber(step, 2)}: ${habit.name}`}
        disabled={value <= 0}
        onClick={() => stepBy(-step)}
      >
        <Minus aria-hidden />
      </Button>
      <Input
        aria-label={`${habit.name}, wartość`}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        className="w-20 text-center tabular-nums"
        value={draft ?? formatNumber(value, 2)}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Zwiększ o ${formatNumber(step, 2)}: ${habit.name}`}
        onClick={() => stepBy(step)}
      >
        <Plus aria-hidden />
      </Button>
      {habit.unit && <span className="text-muted-foreground">{habit.unit}</span>}
    </form>
  );
}

interface Change {
  indexes: readonly number[];
  patch: Partial<DayHabit>;
}

/** Nawyki wybranego dnia: uzupełnianie, wpisywanie liczby i celowe pomijanie. */
export function DayHabits({ day, habits }: { day: ProgressDay; habits: readonly HabitMeta[] }) {
  const { pending, run } = useAction();
  const [states, applyChange] = useOptimistic(day.habits, (current, { indexes, patch }: Change) =>
    current.map((state) => (indexes.includes(state.index) ? { ...state, ...patch } : state)),
  );
  const { date } = day;
  const due = states.filter((state) => !state.skipped);

  function saveValue(habit: HabitMeta, index: number, value: number) {
    applyChange({ indexes: [index], patch: { value, done: value >= habit.targetValue, skipped: false } });
    return setHabitValue({ habitId: habit.id, date, value });
  }

  /** Zmienia tylko nawyki w przeciwnym stanie, więc „Cofnij” nie rusza pominiętych wcześniej. */
  function setDaySkipped(skipped: boolean) {
    const indexes = states.filter((state) => state.skipped !== skipped).map((state) => state.index);
    const habitIds = indexes.map((index) => habits[index].id);
    run(
      () => {
        applyChange({ indexes, patch: { skipped } });
        return setHabitsSkipped({ habitIds, date, skipped });
      },
      {
        success: skipped ? "Pominięto cały dzień" : "Przywrócono cały dzień",
        undo: () => setHabitsSkipped({ habitIds, date, skipped: !skipped }),
      },
    );
  }

  return (
    <section aria-labelledby="day-habits">
      <div className="flex items-center gap-2">
        <h3 id="day-habits" className="font-medium">Nawyki</h3>
        {states.length > 0 && (
          <span className="mr-auto text-muted-foreground tabular-nums">
            {due.length > 0
              ? `${due.filter((state) => state.done).length} z ${due.length}`
              : "dzień pominięty"}
          </span>
        )}
        {states.length > 1 && (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => setDaySkipped(due.length > 0)}
          >
            {due.length > 0 ? "Pomiń cały dzień" : "Przywróć cały dzień"}
          </Button>
        )}
      </div>
      {states.length === 0 ? (
        <p className="mt-2 text-muted-foreground">Na ten dzień nie przypadał żaden nawyk.</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            Pomiń, gdy nawyk celowo odpada, np. przez chorobę lub wyjazd. Taki dzień nie przerywa serii.
          </p>
          <ul className="mt-2 divide-y">
            {states.map((state) => {
              const habit = habits[state.index];
              const description = describe(habit, day);
              const name = (
                <>
                  <span className="block break-words">{habit.name}</span>
                  {state.skipped ? (
                    <span className="block text-xs text-muted-foreground">Pominięty tego dnia</span>
                  ) : (
                    description && (
                      <span className="block text-xs text-muted-foreground tabular-nums">{description}</span>
                    )
                  )}
                </>
              );
              return (
                <li key={habit.id} className="space-y-2 py-2">
                  <div className="flex min-h-9 items-center gap-3 pointer-coarse:min-h-11">
                    <HabitIcon name={habit.icon} className="size-4 shrink-0 text-muted-foreground" />
                    {habit.type === "boolean" && !state.skipped ? (
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <span className="min-w-0 flex-1">{name}</span>
                        <Checkbox
                          checked={state.done}
                          onCheckedChange={(checked) =>
                            run(() => saveValue(habit, state.index, checked ? 1 : 0))
                          }
                        />
                      </label>
                    ) : (
                      <>
                        <span className={cn("min-w-0 flex-1", state.skipped && "text-muted-foreground")}>
                          {name}
                        </span>
                        {!state.skipped && <DoneMark done={state.done} />}
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-20 justify-start text-muted-foreground"
                      aria-label={`${state.skipped ? "Cofnij pominięcie" : "Pomiń"}: ${habit.name}`}
                      onClick={() =>
                        run(() => {
                          applyChange({ indexes: [state.index], patch: { skipped: !state.skipped } });
                          return setHabitSkipped({ habitId: habit.id, date, skipped: !state.skipped });
                        })
                      }
                    >
                      {state.skipped ? <Undo2 aria-hidden /> : <SkipForward aria-hidden />}
                      {state.skipped ? "Cofnij" : "Pomiń"}
                    </Button>
                  </div>
                  {habit.type === "number" && !state.skipped && (
                    <NumberControl
                      habit={habit}
                      value={state.value}
                      save={(value) => saveValue(habit, state.index, value)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
