"use client";

import Link from "next/link";
import { ClipboardList, Moon, Play } from "lucide-react";
import { setRestDay, startWorkout } from "@/actions/workouts";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import type { DateString } from "@/lib/date";
import type { Plan } from "@/lib/workout-queries";
import { formatRange, planSize } from "./workout-format";

export function StartPanel({
  today, plans, isRestDay,
}: {
  today: DateString;
  plans: Plan[];
  isRestDay: boolean;
}) {
  const { pending, run } = useAction();
  const start = (planId: string | null) =>
    run(() => startWorkout({ planId }), { onSuccess: () => window.scrollTo(0, 0) });

  return (
    <div className="space-y-4">
      <section aria-labelledby="start-plans-title">
        <h2 id="start-plans-title" className="mb-3 font-semibold">
          Zacznij z planu
        </h2>
        {plans.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Nie masz jeszcze planu"
            description="Ułóż listę ćwiczeń raz, a każdy trening zaczniesz jednym stuknięciem, z wynikami z poprzedniego razu."
            className="rounded-xl border bg-card"
          >
            <Link href="/trening?tab=plany&plan=nowy" className={buttonVariants()}>
              Ułóż pierwszy plan
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">
            {plans.map((plan) => (
              <li key={plan.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-4">
                <h3 className="font-medium break-words">{plan.name}</h3>
                <p className="mt-0.5 text-sm break-words text-muted-foreground tabular-nums">
                  {planSize(plan.exercises)}
                  {plan.description && ` · ${plan.description}`}
                </p>
                <ul className="my-3 flex-1 space-y-1 text-sm">
                  {plan.exercises.map((exercise) => (
                    <li key={exercise.exerciseId} className="flex justify-between gap-3">
                      <span className="min-w-0 break-words">{exercise.name}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {exercise.targetSets} ×{" "}
                        {formatRange(exercise.targetRepsMin, exercise.targetRepsMax)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="lg"
                  disabled={pending}
                  aria-label={`Rozpocznij trening: ${plan.name}`}
                  onClick={() => start(plan.id)}
                >
                  <Play aria-hidden />
                  Rozpocznij
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
          <div>
            <h2 className="font-semibold">Trening bez planu</h2>
            <p className="mt-1 text-sm text-muted-foreground">Ćwiczenia dodasz w trakcie.</p>
          </div>
          <Button variant="outline" disabled={pending} onClick={() => start(null)}>
            <Play aria-hidden />
            Zacznij pusty
          </Button>
        </section>
        <section className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
          <div>
            <h2 id="rest-day-title" className="flex items-center gap-2 font-semibold">
              <Moon className="size-4 text-chart-2" aria-hidden />
              Dzień regeneracji
            </h2>
            <p id="rest-day-description" className="mt-1 text-sm text-muted-foreground">
              {isRestDay
                ? "Dziś odpoczywasz. Nawyk treningowy jest zaliczony."
                : "Odpoczywasz dziś? Nawyk treningowy i tak się zaliczy."}
            </p>
          </div>
          <Switch
            checked={isRestDay}
            disabled={pending}
            aria-labelledby="rest-day-title"
            aria-describedby="rest-day-description"
            onCheckedChange={(checked) =>
              run(() => setRestDay({ date: today, isRestDay: checked }), {
                success: checked ? "Oznaczono dzień regeneracji." : "Cofnięto dzień regeneracji.",
              })
            }
          />
        </section>
      </div>
    </div>
  );
}
