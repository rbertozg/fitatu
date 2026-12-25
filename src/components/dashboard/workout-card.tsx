"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, ClipboardList, Dumbbell, Moon, Play } from "lucide-react";
import { setRestDay, startWorkout } from "@/actions/workouts";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import type { DashboardPlan, DashboardWorkout } from "@/lib/dashboard-queries";
import { formatDayShort, type DateString } from "@/lib/date";
import { formatNumber, plural } from "@/lib/format";

const NO_PLAN = "bez-planu";
const VISIBLE_EXERCISES = 6;

function PlanPreview({ plan }: { plan: DashboardPlan }) {
  const hidden = plan.exercises.length - VISIBLE_EXERCISES;
  if (plan.exercises.length === 0) {
    return <p className="text-sm text-muted-foreground">Ten plan nie ma jeszcze ćwiczeń.</p>;
  }
  return (
    <ul className="divide-y text-sm">
      {plan.exercises.slice(0, VISIBLE_EXERCISES).map(({ name, sets, repsMin, repsMax }, index) => (
        <li key={index} className="flex justify-between gap-3 py-2">
          <span className="min-w-0 truncate">{name}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {sets} × {repsMin === repsMax ? repsMin : `${repsMin}–${repsMax}`}
          </span>
        </li>
      ))}
      {hidden > 0 && (
        <li className="py-2 text-muted-foreground">
          i {formatNumber(hidden)} {plural(hidden, "kolejne", "kolejne", "kolejnych")}
        </li>
      )}
    </ul>
  );
}

export function WorkoutCard({ date, workout, isRestDay, weeklyTarget }: {
  date: DateString;
  workout: DashboardWorkout;
  isRestDay: boolean;
  weeklyTarget: number;
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [choice, setChoice] = useState<string | null>(null);
  const { active, completedToday, plans, trainingDaysThisWeek } = workout;
  const planId = choice ?? workout.suggestedPlanId ?? NO_PLAN;
  const plan = plans.find((item) => item.id === planId);
  const doneForToday = completedToday.length > 0 || isRestDay;

  const start = () =>
    run(() => startWorkout({ planId: plan?.id ?? null }), { onSuccess: () => router.push("/trening") });
  const toggleRest = () =>
    run(() => setRestDay({ date, isRestDay: !isRestDay }), {
      success: isRestDay ? "Cofnięto dzień regeneracji." : "Oznaczono dzień regeneracji.",
    });

  return (
    <section aria-labelledby="workout-title" className="flex min-w-0 flex-col rounded-xl border bg-card p-4">
      <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
        <h2 id="workout-title" className="font-semibold">Dzisiejszy trening</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {trainingDaysThisWeek} z {weeklyTarget} w tym tygodniu
        </span>
      </div>

      {completedToday.map((session) => (
        <p key={session.id} className="mb-3 flex items-center gap-2 text-sm">
          <CircleCheck className="size-4 shrink-0 text-heat-4" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{session.name}</span>
          <span className="text-muted-foreground">ukończony</span>
        </p>
      ))}
      {isRestDay && (
        <p className="mb-3 flex items-center gap-2 text-sm">
          <Moon className="size-4 shrink-0 text-protein" aria-hidden />
          Dziś dzień regeneracji
        </p>
      )}

      {active ? (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <div>
            <p className="text-lg font-medium">{active.name}</p>
            <p className="text-sm text-muted-foreground">
              {active.date === date ? "Trening w toku" : `W toku od ${formatDayShort(active.date)}`}
            </p>
          </div>
          <Link href="/trening" className={buttonVariants({ size: "lg" })}>
            <Play aria-hidden />
            Wróć do treningu
          </Link>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          {plans.length > 0 ? (
            <>
              <Label htmlFor="dashboard-plan" className="sr-only">Plan treningowy</Label>
              <Select
                items={[...plans.map(({ id, name }) => ({ value: id, label: name })), { value: NO_PLAN, label: "Bez planu" }]}
                value={planId}
                onValueChange={(value) => setChoice(value)}
              >
                <SelectTrigger id="dashboard-plan" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plans.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>{name}</SelectItem>
                  ))}
                  <SelectItem value={NO_PLAN}>Bez planu</SelectItem>
                </SelectContent>
              </Select>
              {plan ? (
                <PlanPreview plan={plan} />
              ) : (
                <p className="text-sm text-muted-foreground">Ćwiczenia dodasz już w trakcie treningu.</p>
              )}
            </>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Nie masz jeszcze planu"
              description="Ułóż plan raz, a każdy trening zacznie się z gotową listą ćwiczeń."
            >
              <Link href="/trening?tab=plany" className={buttonVariants({ variant: "outline" })}>
                Ułóż plan
              </Link>
            </EmptyState>
          )}
          <div className="mt-auto grid gap-2 pt-1 sm:grid-cols-2 xl:max-[1399px]:grid-cols-1">
            <Button size="lg" variant={doneForToday ? "outline" : "default"} disabled={pending} onClick={start}>
              <Dumbbell aria-hidden />
              Rozpocznij trening
            </Button>
            <Button size="lg" variant="outline" disabled={pending} aria-pressed={isRestDay} onClick={toggleRest}>
              <Moon aria-hidden />
              {isRestDay ? "Cofnij regenerację" : "Dzień regeneracji"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
