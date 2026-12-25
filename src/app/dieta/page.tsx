import type { Metadata } from "next";
import { DiaryView } from "@/components/nutrition/diary-view";
import { MAX_DATE, MIN_DATE } from "@/components/nutrition/meals";
import { withDb } from "@/db";
import type { MealType } from "@/db/schema";
import { getDailySummary } from "@/lib/daily-summary";
import { isDateString, todayString } from "@/lib/date";
import { getDiaryData } from "@/lib/nutrition-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dieta" };

function mealForHour(hour: number): MealType {
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 18) return "snack";
  return "dinner";
}

/** Parametry `dodaj` i `posilek` czyta w przeglądarce `useQuickAdd`. */
export default async function DietPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { date: requested } = await searchParams;
  const today = todayString();
  const date =
    isDateString(requested) && requested >= MIN_DATE && requested <= MAX_DATE
      ? requested
      : today;
  const [data, summary] = await withDb(() =>
    Promise.all([getDiaryData(date), getDailySummary(date)]),
  );
  return (
    <DiaryView
      date={date}
      today={today}
      defaultMeal={mealForHour(new Date().getHours())}
      goals={summary.goals}
      data={data}
    />
  );
}
