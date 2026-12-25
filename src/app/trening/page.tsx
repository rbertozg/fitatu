import type { Metadata } from "next";
import { ActiveTab } from "@/components/workouts/active-tab";
import { ExercisesTab } from "@/components/workouts/exercises-tab";
import { HISTORY_PAGE_SIZE } from "@/components/workouts/history-page-size";
import { HistoryTab } from "@/components/workouts/history-tab";
import { PlansTab } from "@/components/workouts/plans-tab";
import { WORKOUT_TABS, WorkoutTabs, type WorkoutTab } from "@/components/workouts/workout-tabs";
import { withDb } from "@/db/errors";
import { todayString } from "@/lib/date";
import {
  getActiveSession,
  getExerciseOptions,
  getExercises,
  getHistory,
  getPlans,
  getWeeklyMuscleSets,
  isRestDay,
} from "@/lib/workout-queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Trening" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WorkoutPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tab = WORKOUT_TABS.find(({ id }) => id === params.tab)?.id ?? "aktywny";
  const limit = Math.min(2000, Math.max(HISTORY_PAGE_SIZE, Math.floor(Number(params.ile)) || 0));

  return (
    <div className="space-y-5">
      <WorkoutTabs active={tab} />
      {await renderTab(tab, limit)}
    </div>
  );
}

async function renderTab(tab: WorkoutTab, historyLimit: number) {
  const today = todayString();
  switch (tab) {
    case "aktywny": {
      const [session, plans, exercises, restDay] = await withDb(() =>
        Promise.all([getActiveSession(), getPlans(), getExerciseOptions(), isRestDay(today)]),
      );
      return (
        <ActiveTab
          today={today}
          session={session}
          plans={plans}
          exercises={exercises}
          isRestDay={restDay}
        />
      );
    }
    case "plany": {
      const [plans, exercises] = await withDb(() =>
        Promise.all([getPlans(), getExerciseOptions()]),
      );
      return <PlansTab plans={plans} exercises={exercises} />;
    }
    case "cwiczenia":
      return <ExercisesTab exercises={await withDb(getExercises)} />;
    case "historia": {
      const [history, muscles] = await withDb(() =>
        Promise.all([getHistory(historyLimit), getWeeklyMuscleSets(today)]),
      );
      return <HistoryTab history={history} muscles={muscles} today={today} limit={historyLimit} />;
    }
  }
}
