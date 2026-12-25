import { and, asc, count, countDistinct, desc, eq, getTableColumns, gt } from "drizzle-orm";
import { RECENT_DAYS } from "@/components/progress/period-stats";
import { db } from "@/db";
import {
  bodyMetrics,
  exercises,
  habitLogs,
  habits,
  workoutSessions,
  workoutSets,
  type Habit,
  type HabitType,
} from "@/db/schema";
import { getCurrentUserId } from "./auth";
import {
  computeStreaks,
  getDailySummaries,
  getSettings,
  levelFromRatio,
  type DaySummary,
  type Goals,
  type HeatmapLevel,
  type SettingsValues,
  type Streaks,
} from "./daily-summary";
import { addDays, type DateString } from "./date";
import { epley1Rm, type Macros } from "./fitness";

/** Serie i skuteczność jednego nawyku; dni pominięte i nieaktywne się nie liczą. */
export interface HabitStats {
  current: number;
  longest: number;
  /** Dni zaliczone z ostatnich 30 pełnych dni. */
  recentDone: number;
  /** Dni do wykonania z ostatnich 30 pełnych dni. */
  recentDue: number;
}

export interface HabitMeta {
  id: string;
  name: string;
  icon: string;
  type: HabitType;
  /** Dla nawyków auto cel z ustawień; cel z danego dnia jest w `ProgressDay.goals`. */
  targetValue: number;
  unit: string | null;
  archived: boolean;
  stats: HabitStats;
}

/** Stan nawyku w danym dniu; opis nawyku leży raz w `YearProgress.habits`. */
export interface DayHabit {
  /** Indeks w `YearProgress.habits`. */
  index: number;
  value: number;
  done: boolean;
  skipped: boolean;
  level: HeatmapLevel;
}

export interface ProgressDay extends Macros {
  date: DateString;
  hasWorkout: boolean;
  isRestDay: boolean;
  /** Cele obowiązujące tego dnia. */
  goals: Goals;
  /** Nawyki do wykonania, bez pominiętych. */
  activeCount: number;
  completedCount: number;
  percent: number;
  level: HeatmapLevel;
  /** Nawyki przypadające na ten dzień, także pominięte. */
  habits: DayHabit[];
}

export interface WeightEntry {
  date: DateString;
  weightKg: number;
}

export interface YearProgress {
  settings: SettingsValues;
  habits: HabitMeta[];
  days: ProgressDay[];
  streaks: Streaks;
  weights: WeightEntry[];
}

export interface StrengthPoint {
  sessionId: string;
  date: DateString;
  best1Rm: number;
  /** Seria, z której wyszedł najlepszy szacowany 1RM. */
  bestSet: { weightKg: number; reps: number };
  maxWeight: number;
}

export interface ExerciseOption {
  id: string;
  name: string;
  sessions: number;
}

export interface StrengthProgress {
  options: ExerciseOption[];
  selectedId: string | null;
  points: StrengthPoint[];
}

export type HabitRow = Habit & { logCount: number; stats: HabitStats };

const NO_STATS: HabitStats = { current: 0, longest: 0, recentDone: 0, recentDue: 0 };

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Statystyki każdego nawyku z kolejnych dni (rosnąco, ostatni = dziś). */
export function computeHabitStats(
  days: readonly DaySummary[],
  today: DateString,
): Map<string, HabitStats> {
  const recentFrom = addDays(today, -RECENT_DAYS);
  const byHabit = new Map<string, HabitStats>();
  for (const day of days) {
    for (const { habitId, completed, skipped } of day.habits) {
      if (skipped) continue;
      const stats = byHabit.get(habitId) ?? { ...NO_STATS };
      byHabit.set(habitId, stats);
      if (completed) {
        stats.current += 1;
        stats.longest = Math.max(stats.longest, stats.current);
      } else if (day.date !== today) {
        stats.current = 0;
      }
      if (day.date >= recentFrom && day.date < today) {
        stats.recentDue += 1;
        if (completed) stats.recentDone += 1;
      }
    }
  }
  return byHabit;
}

function toHabitMeta(habit: Habit, settings: SettingsValues, stats: HabitStats): HabitMeta {
  const base = {
    id: habit.id,
    name: habit.name,
    icon: habit.icon,
    type: habit.type,
    archived: habit.archivedDate !== null,
    stats,
  };
  switch (habit.type) {
    case "auto_kcal":
      return { ...base, targetValue: settings.dailyKcalTarget, unit: "kcal" };
    case "auto_protein":
      return { ...base, targetValue: settings.proteinTargetG, unit: "g" };
    case "auto_workout":
      return { ...base, targetValue: 1, unit: null };
    default:
      return { ...base, targetValue: habit.targetValue, unit: habit.unit };
  }
}

function toProgressDay(day: DaySummary, indexById: ReadonlyMap<string, number>): ProgressDay {
  return {
    date: day.date,
    kcal: round1(day.kcal),
    proteinG: round1(day.proteinG),
    carbsG: round1(day.carbsG),
    fatG: round1(day.fatG),
    hasWorkout: day.hasWorkout,
    isRestDay: day.isRestDay,
    goals: day.goals,
    activeCount: day.activeCount,
    completedCount: day.completedCount,
    percent: day.percent,
    level: day.level,
    habits: day.habits.flatMap((status) => {
      const index = indexById.get(status.habitId);
      if (index === undefined) return [];
      return [
        {
          index,
          value: Math.round(status.value * 100) / 100,
          done: status.completed,
          skipped: status.skipped,
          level: status.skipped ? 0 : levelFromRatio(status.progress),
        },
      ];
    }),
  };
}

/** Czyste złożenie widoku z całej historii dni (rosnąco, ostatni = dziś). */
export function buildYearProgress({
  today, settings, habitRows, days, weights,
}: {
  today: DateString;
  settings: SettingsValues;
  habitRows: readonly Habit[];
  days: readonly DaySummary[];
  weights: WeightEntry[];
}): YearProgress {
  const indexById = new Map(habitRows.map((habit, index) => [habit.id, index]));
  const stats = computeHabitStats(days, today);
  return {
    settings,
    habits: habitRows.map((habit) => toHabitMeta(habit, settings, stats.get(habit.id) ?? NO_STATS)),
    days: days.slice(-365).map((day) => toProgressDay(day, indexById)),
    streaks: computeStreaks(days, today),
    weights,
  };
}

/** Od pierwszego nawyku, a co najmniej rok wstecz: tyle trzeba do najdłuższych serii. */
function historyStart(habitRows: readonly Habit[], today: DateString): DateString {
  return habitRows.reduce(
    (start, { createdDate }) => (createdDate < start ? createdDate : start),
    addDays(today, -364),
  );
}

export async function getYearProgress(today: DateString): Promise<YearProgress> {
  const userId = await getCurrentUserId();
  const [settings, habitRows, weights] = await Promise.all([
    getSettings(),
    db
      .select()
      .from(habits)
      .where(eq(habits.userId, userId))
      .orderBy(asc(habits.sortOrder), asc(habits.id)),
    db
      .select({ date: bodyMetrics.date, weightKg: bodyMetrics.weightKg })
      .from(bodyMetrics)
      .where(eq(bodyMetrics.userId, userId))
      .orderBy(asc(bodyMetrics.date)),
  ]);
  const days = await getDailySummaries(historyStart(habitRows, today), today);
  return buildYearProgress({ today, settings, habitRows, days, weights });
}

/** Progresja z ukończonych serii roboczych z ciężarem w zakończonych treningach. */
export async function getStrengthProgress(requestedId: string | null): Promise<StrengthProgress> {
  const userId = await getCurrentUserId();
  const countedSets = and(
    eq(workoutSessions.userId, userId),
    eq(workoutSessions.status, "completed"),
    eq(workoutSets.completed, true),
    eq(workoutSets.isWarmup, false),
    gt(workoutSets.weightKg, 0),
    gt(workoutSets.reps, 0),
  );
  const options = await db
    .select({
      id: exercises.id,
      name: exercises.name,
      sessions: countDistinct(workoutSets.sessionId),
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(countedSets)
    .groupBy(exercises.id, exercises.name)
    // Najczęściej trenowane na górze listy; pierwsze jest też domyślne.
    .orderBy(desc(countDistinct(workoutSets.sessionId)), asc(exercises.name));

  const selected = options.find((option) => option.id === requestedId) ?? options.at(0);
  if (!selected) return { options, selectedId: null, points: [] };

  const sets = await db
    .select({
      sessionId: workoutSets.sessionId,
      date: workoutSessions.date,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(and(countedSets, eq(workoutSets.exerciseId, selected.id)))
    .orderBy(asc(workoutSessions.date), asc(workoutSessions.startedAt));

  return { options, selectedId: selected.id, points: buildStrengthPoints(sets) };
}

/** Jeden punkt na trening; serie w kolejności treningów. */
export function buildStrengthPoints(
  sets: readonly { sessionId: string; date: DateString; weightKg: number; reps: number }[],
): StrengthPoint[] {
  const bySession = new Map<string, StrengthPoint>();
  for (const { sessionId, date, weightKg, reps } of sets) {
    const best1Rm = round1(epley1Rm(weightKg, reps));
    const point = bySession.get(sessionId);
    if (!point) {
      bySession.set(sessionId, { sessionId, date, best1Rm, bestSet: { weightKg, reps }, maxWeight: weightKg });
      continue;
    }
    point.maxWeight = Math.max(point.maxWeight, weightKg);
    if (best1Rm > point.best1Rm) {
      point.best1Rm = best1Rm;
      point.bestSet = { weightKg, reps };
    }
  }
  return [...bySession.values()];
}

/** Wszystkie nawyki, także zarchiwizowane, z liczbą zapisów i statystykami. */
export async function getHabitRows(today: DateString): Promise<HabitRow[]> {
  const userId = await getCurrentUserId();
  const rows = await db
    .select({ ...getTableColumns(habits), logCount: count(habitLogs.id) })
    .from(habits)
    .leftJoin(habitLogs, eq(habitLogs.habitId, habits.id))
    .where(eq(habits.userId, userId))
    .groupBy(habits.id)
    .orderBy(asc(habits.sortOrder), asc(habits.id));
  if (rows.length === 0) return [];
  const stats = computeHabitStats(await getDailySummaries(historyStart(rows, today), today), today);
  return rows.map((row) => ({ ...row, stats: stats.get(row.id) ?? NO_STATS }));
}
