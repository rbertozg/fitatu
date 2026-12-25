import { ActivityCard } from "@/components/dashboard/activity-card";
import { GettingStarted, type SetupStep } from "@/components/dashboard/getting-started";
import { HabitsCard } from "@/components/dashboard/habits-card";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { NutritionCard } from "@/components/dashboard/nutrition-card";
import { WorkoutCard } from "@/components/dashboard/workout-card";
import { withDb } from "@/db";
import { DEFAULT_SETTINGS, getOverview, getSettings } from "@/lib/daily-summary";
import { getDashboardWorkout, getLatestWeight, getMealTotals } from "@/lib/dashboard-queries";
import { todayString } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const date = todayString();
  const [{ today, streaks, year }, settings, meals, workout, latestWeight] = await withDb(() =>
    Promise.all([getOverview(date), getSettings(), getMealTotals(date), getDashboardWorkout(date), getLatestWeight()]),
  );

  const steps: SetupStep[] = [
    {
      title: "Ustal cele",
      description: "Kalorie, makro i liczba treningów w tygodniu.",
      href: "/postep?tab=ustawienia",
      // `getSettings` zwraca ten sam obiekt domyślny, dopóki nic nie zapisano.
      done: settings !== DEFAULT_SETTINGS,
    },
    {
      title: "Dodaj nawyki",
      description: "Z nich powstaje heatmapa i seria.",
      href: "/postep?tab=nawyki",
      done: year.some((day) => day.habits.length > 0),
    },
    {
      title: "Ułóż plan treningowy",
      description: "Ćwiczenia, serie i zakres powtórzeń.",
      href: "/trening?tab=plany",
      done: workout.plans.length > 0,
    },
    {
      title: "Zapisz pierwszy posiłek",
      description: "Wyszukaj produkt i podaj porcję.",
      href: "/dieta?dodaj=1",
      done: year.some((day) => day.kcal > 0),
    },
  ];

  // Kolejność w kodzie jest kolejnością na telefonie; `lg:order-first` przenosi heatmapę wyżej.
  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <GettingStarted steps={steps} />
      <KpiRow today={today} streaks={streaks} />
      <HabitsCard date={date} habits={today.habits} latestWeight={latestWeight} />
      <WorkoutCard
        date={date}
        workout={workout}
        isRestDay={today.isRestDay}
        weeklyTarget={settings.weeklyWorkoutTarget}
      />
      <NutritionCard today={today} meals={meals} />
      <ActivityCard days={year} streaks={streaks} />
    </div>
  );
}
