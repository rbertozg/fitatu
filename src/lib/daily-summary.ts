import { cache } from "react";
import { and, asc, between, eq, min, sum } from "drizzle-orm";
import { db } from "@/db";
import {
  foodLogs,
  goalHistory,
  habitLogs,
  habits,
  restDays,
  userSettings,
  workoutSessions,
  type GoalHistory,
  type Habit,
  type HabitType,
  type UserSettings,
} from "@/db/schema";
import { getCurrentUserId } from "./auth";
import { addDays, eachDay, isoWeekday, type DateString } from "./date";
import type { Macros } from "./fitness";

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export type SettingsValues = Omit<UserSettings, "id" | "userId" | "updatedAt">;

/** Cele, które mogą się zmieniać w czasie. */
export type Goals = Pick<
  SettingsValues,
  "dailyKcalTarget" | "proteinTargetG" | "carbsTargetG" | "fatTargetG" | "kcalTolerance"
>;

export const DEFAULT_SETTINGS: SettingsValues = {
  displayName: "Właściciel",
  dailyKcalTarget: 2400,
  proteinTargetG: 160,
  carbsTargetG: 260,
  fatTargetG: 75,
  kcalTolerance: 150,
  weeklyWorkoutTarget: 4,
};

export interface HabitStatus {
  habitId: string;
  name: string;
  icon: string;
  type: HabitType;
  /** Dla nawyków auto: aktualny cel z ustawień. */
  targetValue: number;
  unit: string | null;
  value: number;
  completed: boolean;
  /** Celowo pominięty: nie wchodzi do `activeCount`. */
  skipped: boolean;
  /** Postęp 0..1 (nawyki liczbowe mogą być częściowe). */
  progress: number;
}

export interface DaySummary extends Macros {
  date: DateString;
  hasWorkout: boolean;
  isRestDay: boolean;
  /** Cele obowiązujące tego dnia. */
  goals: Goals;
  habits: HabitStatus[];
  /** Nawyki do wykonania, bez pominiętych. */
  activeCount: number;
  completedCount: number;
  /** 0..100 */
  percent: number;
  level: HeatmapLevel;
}

export interface Streaks {
  current: number;
  longest: number;
}

/** Dzień zalicza się do serii od tego poziomu heatmapy (≥ 67% nawyków). */
export const STREAK_MIN_LEVEL: HeatmapLevel = 3;

export function levelFromRatio(ratio: number): HeatmapLevel {
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 4;
  const percent = Math.round(ratio * 100);
  if (percent <= 33) return 1;
  if (percent <= 66) return 2;
  return 3;
}

export function isHabitActiveOn(
  habit: Pick<Habit, "createdDate" | "archivedDate" | "activeDays">,
  date: DateString,
): boolean {
  return (
    habit.createdDate <= date &&
    (habit.archivedDate === null || habit.archivedDate > date) &&
    habit.activeDays.includes(isoWeekday(date))
  );
}

export interface HabitLogFacts {
  value: number;
  completed: boolean;
  skipped: boolean;
}

export interface DayFacts {
  macros: Macros;
  hasWorkout: boolean;
  isRestDay: boolean;
  /** habitId → zapis z dnia */
  logs: ReadonlyMap<string, HabitLogFacts>;
}

const EMPTY_MACROS: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

/** Cele z dnia `date`: ostatni wpis historii nie późniejszy niż ten dzień. */
export function goalsOn(
  date: DateString,
  /** Rosnąco po `effectiveFrom`. */
  history: readonly (Goals & Pick<GoalHistory, "effectiveFrom">)[],
  current: Goals,
): Goals {
  const entry = history.findLast(({ effectiveFrom }) => effectiveFrom <= date) ?? history[0] ?? current;
  return {
    dailyKcalTarget: entry.dailyKcalTarget,
    proteinTargetG: entry.proteinTargetG,
    carbsTargetG: entry.carbsTargetG,
    fatTargetG: entry.fatTargetG,
    kcalTolerance: entry.kcalTolerance,
  };
}

function evaluateHabit(habit: Habit, facts: DayFacts, goals: Goals): HabitStatus {
  const log = facts.logs.get(habit.id);
  const base = {
    habitId: habit.id,
    name: habit.name,
    icon: habit.icon,
    type: habit.type,
    skipped: log?.skipped ?? false,
  };
  const { kcal, proteinG } = facts.macros;

  switch (habit.type) {
    case "auto_kcal": {
      const target = goals.dailyKcalTarget;
      const completed = kcal > 0 && Math.abs(kcal - target) <= goals.kcalTolerance;
      const progress = completed ? 1 : Math.min(0.99, target > 0 ? kcal / target : 0);
      return { ...base, targetValue: target, unit: "kcal", value: kcal, completed, progress };
    }
    case "auto_protein": {
      const target = goals.proteinTargetG;
      const completed = proteinG >= target * 0.9;
      const progress = completed ? 1 : proteinG / target;
      return { ...base, targetValue: target, unit: "g", value: proteinG, completed, progress };
    }
    case "auto_workout": {
      const completed = facts.hasWorkout || facts.isRestDay;
      const value = completed ? 1 : 0;
      return { ...base, targetValue: 1, unit: null, value, completed, progress: value };
    }
    default: {
      const value = log?.value ?? 0;
      const completed = log?.completed ?? false;
      const partial = habit.targetValue > 0 ? Math.min(0.99, value / habit.targetValue) : 0;
      return {
        ...base,
        targetValue: habit.targetValue,
        unit: habit.unit,
        value,
        completed,
        progress: completed ? 1 : partial,
      };
    }
  }
}

/** Czysta logika dnia, bez dostępu do bazy. */
export function summarizeDay(
  date: DateString,
  allHabits: readonly Habit[],
  facts: DayFacts,
  goals: Goals,
): DaySummary {
  const statuses = allHabits
    .filter((habit) => isHabitActiveOn(habit, date))
    .map((habit) => evaluateHabit(habit, facts, goals));
  const counted = statuses.filter((status) => !status.skipped);
  const activeCount = counted.length;
  const completedCount = counted.filter((status) => status.completed).length;
  const ratio = activeCount > 0 ? completedCount / activeCount : 0;
  return {
    date,
    ...facts.macros,
    hasWorkout: facts.hasWorkout,
    isRestDay: facts.isRestDay,
    goals,
    habits: statuses,
    activeCount,
    completedCount,
    percent: Math.round(ratio * 100),
    level: levelFromRatio(ratio),
  };
}

/**
 * Serie z kolejnych dni (rosnąco, ostatni = dziś). Dni bez aktywnych nawyków
 * są neutralne, a niedokończony dzisiejszy dzień nie przerywa serii.
 */
export function computeStreaks(days: readonly DaySummary[], today: DateString): Streaks {
  let current = 0;
  let longest = 0;
  for (const day of days) {
    if (day.activeCount === 0) continue;
    if (day.level >= STREAK_MIN_LEVEL) {
      current += 1;
      longest = Math.max(longest, current);
    } else if (day.date !== today) {
      current = 0;
    }
  }
  return { current, longest };
}

export const getSettings = cache(async (): Promise<SettingsValues> => {
  const userId = await getCurrentUserId();
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  if (!row) return DEFAULT_SETTINGS;
  return {
    displayName: row.displayName,
    dailyKcalTarget: row.dailyKcalTarget,
    proteinTargetG: row.proteinTargetG,
    carbsTargetG: row.carbsTargetG,
    fatTargetG: row.fatTargetG,
    kcalTolerance: row.kcalTolerance,
    weeklyWorkoutTarget: row.weeklyWorkoutTarget,
  };
});

export async function getGoalHistory(): Promise<GoalHistory[]> {
  const userId = await getCurrentUserId();
  return db
    .select()
    .from(goalHistory)
    .where(eq(goalHistory.userId, userId))
    .orderBy(asc(goalHistory.effectiveFrom));
}

/** Podsumowania dla każdego dnia z zakresu (włącznie), w stałej liczbie zapytań. */
export async function getDailySummaries(from: DateString, to: DateString): Promise<DaySummary[]> {
  const userId = await getCurrentUserId();
  const [settings, goals, habitRows, foodRows, workoutRows, restRows, logRows] = await Promise.all([
    getSettings(),
    getGoalHistory(),
    db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.sortOrder), asc(habits.id)),
    db
      .select({
        date: foodLogs.date,
        kcal: sum(foodLogs.kcal).mapWith(Number),
        proteinG: sum(foodLogs.proteinG).mapWith(Number),
        carbsG: sum(foodLogs.carbsG).mapWith(Number),
        fatG: sum(foodLogs.fatG).mapWith(Number),
      })
      .from(foodLogs)
      .where(and(eq(foodLogs.userId, userId), between(foodLogs.date, from, to)))
      .groupBy(foodLogs.date),
    db
      .selectDistinct({ date: workoutSessions.date })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "completed"),
          between(workoutSessions.date, from, to),
        ),
      ),
    db
      .select({ date: restDays.date })
      .from(restDays)
      .where(and(eq(restDays.userId, userId), between(restDays.date, from, to))),
    db
      .select({
        habitId: habitLogs.habitId,
        date: habitLogs.date,
        value: habitLogs.value,
        completed: habitLogs.completed,
        skipped: habitLogs.skipped,
      })
      .from(habitLogs)
      .where(and(eq(habitLogs.userId, userId), between(habitLogs.date, from, to))),
  ]);

  const macrosByDate = new Map<string, Macros>(
    foodRows.map(({ date, kcal, proteinG, carbsG, fatG }) => [date, { kcal, proteinG, carbsG, fatG }]),
  );
  const workoutDates = new Set(workoutRows.map((row) => row.date));
  const restDates = new Set(restRows.map((row) => row.date));
  const logsByDate = new Map<string, Map<string, HabitLogFacts>>();
  for (const { date, habitId, value, completed, skipped } of logRows) {
    const logs = logsByDate.get(date) ?? new Map<string, HabitLogFacts>();
    logs.set(habitId, { value, completed, skipped });
    logsByDate.set(date, logs);
  }

  return eachDay(from, to).map((date) =>
    summarizeDay(
      date,
      habitRows,
      {
        macros: macrosByDate.get(date) ?? EMPTY_MACROS,
        hasWorkout: workoutDates.has(date),
        isRestDay: restDates.has(date),
        logs: logsByDate.get(date) ?? new Map(),
      },
      goalsOn(date, goals, settings),
    ),
  );
}

export async function getDailySummary(date: DateString): Promise<DaySummary> {
  const [summary] = await getDailySummaries(date, date);
  return summary;
}

export interface Overview {
  today: DaySummary;
  streaks: Streaks;
  /** Ostatnie ~53 tygodnie, rosnąco, do dziś włącznie. */
  year: DaySummary[];
}

/** Dziś + serie + rok do heatmapy. Layout i strona dzielą jeden wynik na żądanie. */
export const getOverview = cache(async (today: DateString): Promise<Overview> => {
  const userId = await getCurrentUserId();
  const yearStart = addDays(today, -364);
  const [first] = await db
    .select({ date: min(habits.createdDate) })
    .from(habits)
    .where(eq(habits.userId, userId));
  const from = first?.date && first.date < yearStart ? first.date : yearStart;
  const days = await getDailySummaries(from, today);
  return {
    today: days[days.length - 1],
    streaks: computeStreaks(days, today),
    year: days.slice(-365),
  };
});
