import { and, asc, count, countDistinct, desc, eq, gt, gte, inArray, lte, max } from "drizzle-orm";
import { db, type Database, type Transaction } from "@/db";
import {
  exercises,
  restDays,
  workoutPlanExercises,
  workoutPlans,
  workoutSessions,
  workoutSets,
} from "@/db/schema";
import { getCurrentUserId } from "./auth";
import { addDays, type DateString } from "./date";
import { epley1Rm } from "./fitness";

type Executor = Database | Transaction;

export interface SetValues {
  weightKg: number;
  reps: number;
}

/** Ostatni ukończony trening z danym ćwiczeniem; tylko serie robocze. */
export interface LastPerformance {
  date: DateString;
  sets: SetValues[];
}

export interface ExerciseBest {
  maxWeightKg: number;
  best1RmKg: number;
}

export interface ActiveSet extends SetValues {
  id: string;
  completed: boolean;
  isWarmup: boolean;
}

export interface ActiveExercise {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  target: { sets: number; repsMin: number; repsMax: number } | null;
  /** Przerwa z planu; `null` = ostatnio wybrana w liczniku. */
  restSeconds: number | null;
  last: LastPerformance | null;
  sets: ActiveSet[];
}

export interface ActiveSession {
  id: string;
  name: string;
  date: DateString;
  startedAtMs: number;
  notes: string;
  exercises: ActiveExercise[];
}

export interface PlanTargets {
  exerciseId: string;
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
}

export interface PlanExercise extends PlanTargets {
  name: string;
  restSeconds: number | null;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  exercises: PlanExercise[];
}

export interface ExerciseOption {
  id: string;
  name: string;
  muscleGroup: string;
}

export interface ExerciseListItem extends ExerciseOption {
  notes: string;
  /** Liczba serii w historii i aktywnym treningu; > 0 blokuje usunięcie. */
  setCount: number;
  planCount: number;
  best: ExerciseBest | null;
}

export interface HistorySet extends SetValues {
  id: string;
  isWarmup: boolean;
  isPr: boolean;
}

export interface HistoryExercise {
  exerciseId: string;
  name: string;
  sets: HistorySet[];
}

export interface HistorySession {
  id: string;
  name: string;
  date: DateString;
  durationMinutes: number | null;
  notes: string;
  /** Objętość i liczba serii bez rozgrzewki. */
  volumeKg: number;
  setCount: number;
  prCount: number;
  exercises: HistoryExercise[];
}

export type HistoryItem =
  | { kind: "session"; date: DateString; session: HistorySession }
  | { kind: "rest"; date: DateString };

export interface History {
  items: HistoryItem[];
  hasMore: boolean;
  /** Wszystkie dni regeneracji, dla formularza oznaczania. */
  restDates: DateString[];
}

/** Serie robocze na partię mięśni. */
export interface MuscleSets {
  muscleGroup: string;
  sets: number;
}

export interface WorkoutRecord extends SetValues {
  exerciseName: string;
  est1RmKg: number;
  previous: ExerciseBest;
}

/** Różnica między składem treningu a planem, z którego powstał. */
export interface PlanChange {
  planId: string;
  planName: string;
  added: string[];
  removed: string[];
  /** Pełny skład treningu; cele nowych ćwiczeń wynikają z wykonanych serii. */
  exercises: PlanTargets[];
}

export interface FinishResult {
  name: string;
  volumeKg: number;
  setCount: number;
  durationMinutes: number;
  records: WorkoutRecord[];
  planChange: PlanChange | null;
}

/** Rozgrzewka nie jest wynikiem: pomijają ją rekordy, „poprzednio”, objętość i liczniki serii. */
const isWorkingSet = and(eq(workoutSets.completed, true), eq(workoutSets.isWarmup, false));

/** Serie robocze z ostatniego ukończonego treningu, w którym wystąpiło dane ćwiczenie. */
export async function getLastPerformances(
  executor: Executor,
  userId: string,
  exerciseIds: string[],
): Promise<Map<string, LastPerformance>> {
  const result = new Map<string, LastPerformance>();
  if (exerciseIds.length === 0) return result;

  const latest = executor
    .selectDistinctOn([workoutSets.exerciseId], {
      exerciseId: workoutSets.exerciseId,
      sessionId: workoutSets.sessionId,
      date: workoutSessions.date,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(workoutSessions.status, "completed"),
        isWorkingSet,
        inArray(workoutSets.exerciseId, exerciseIds),
      ),
    )
    .orderBy(workoutSets.exerciseId, desc(workoutSessions.date), desc(workoutSessions.startedAt))
    .as("latest");

  const rows = await executor
    .select({
      exerciseId: workoutSets.exerciseId,
      date: latest.date,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
    })
    .from(workoutSets)
    .innerJoin(
      latest,
      and(
        eq(workoutSets.sessionId, latest.sessionId),
        eq(workoutSets.exerciseId, latest.exerciseId),
      ),
    )
    .where(isWorkingSet)
    .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber));

  for (const { exerciseId, date, weightKg, reps } of rows) {
    const entry = result.get(exerciseId) ?? { date, sets: [] };
    entry.sets.push({ weightKg, reps });
    result.set(exerciseId, entry);
  }
  return result;
}

/** Najlepsze wyniki z ukończonych treningów; brak wpisu = brak historii ćwiczenia. */
export async function getExerciseBests(
  executor: Executor,
  userId: string,
  exerciseIds?: string[],
): Promise<Map<string, ExerciseBest>> {
  const bests = new Map<string, ExerciseBest>();
  if (exerciseIds?.length === 0) return bests;

  // Dla ustalonej liczby powtórzeń najwyższe 1RM daje najwyższy ciężar.
  const rows = await executor
    .select({
      exerciseId: workoutSets.exerciseId,
      reps: workoutSets.reps,
      weightKg: max(workoutSets.weightKg),
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(workoutSessions.status, "completed"),
        isWorkingSet,
        gt(workoutSets.reps, 0),
        exerciseIds ? inArray(workoutSets.exerciseId, exerciseIds) : undefined,
      ),
    )
    .groupBy(workoutSets.exerciseId, workoutSets.reps);

  for (const { exerciseId, reps, weightKg } of rows) {
    const weight = weightKg ?? 0;
    const best = bests.get(exerciseId) ?? { maxWeightKg: 0, best1RmKg: 0 };
    bests.set(exerciseId, {
      maxWeightKg: Math.max(best.maxWeightKg, weight),
      best1RmKg: Math.max(best.best1RmKg, epley1Rm(weight, reps)),
    });
  }
  return bests;
}

export async function getActiveSession(): Promise<ActiveSession | null> {
  const userId = await getCurrentUserId();
  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "in_progress")));
  if (!session) return null;

  const [setRows, targetRows] = await Promise.all([
    db
      .select({
        id: workoutSets.id,
        exerciseId: workoutSets.exerciseId,
        name: exercises.name,
        muscleGroup: exercises.muscleGroup,
        weightKg: workoutSets.weightKg,
        reps: workoutSets.reps,
        completed: workoutSets.completed,
        isWarmup: workoutSets.isWarmup,
      })
      .from(workoutSets)
      .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(eq(workoutSets.sessionId, session.id))
      .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber), asc(workoutSets.id)),
    session.planId
      ? db
          .select({
            exerciseId: workoutPlanExercises.exerciseId,
            sets: workoutPlanExercises.targetSets,
            repsMin: workoutPlanExercises.targetRepsMin,
            repsMax: workoutPlanExercises.targetRepsMax,
            restSeconds: workoutPlanExercises.restSeconds,
          })
          .from(workoutPlanExercises)
          .where(eq(workoutPlanExercises.planId, session.planId))
      : [],
  ]);

  const planned = new Map(targetRows.map((row) => [row.exerciseId, row]));
  const byExercise = new Map<string, ActiveExercise>();
  for (const { exerciseId, name, muscleGroup, ...set } of setRows) {
    const plan = planned.get(exerciseId);
    const entry = byExercise.get(exerciseId) ?? {
      exerciseId,
      name,
      muscleGroup,
      target: plan ? { sets: plan.sets, repsMin: plan.repsMin, repsMax: plan.repsMax } : null,
      restSeconds: plan?.restSeconds ?? null,
      last: null,
      sets: [],
    };
    entry.sets.push(set);
    byExercise.set(exerciseId, entry);
  }
  const last = await getLastPerformances(db, userId, [...byExercise.keys()]);

  return {
    id: session.id,
    name: session.name,
    date: session.date,
    startedAtMs: session.startedAt.getTime(),
    notes: session.notes ?? "",
    exercises: [...byExercise.values()].map((exercise) => ({
      ...exercise,
      last: last.get(exercise.exerciseId) ?? null,
    })),
  };
}

export async function getPlans(): Promise<Plan[]> {
  const userId = await getCurrentUserId();
  const [planRows, exerciseRows] = await Promise.all([
    db
      .select()
      .from(workoutPlans)
      .where(eq(workoutPlans.userId, userId))
      .orderBy(asc(workoutPlans.createdAt), asc(workoutPlans.name)),
    db
      .select({
        planId: workoutPlanExercises.planId,
        exerciseId: workoutPlanExercises.exerciseId,
        name: exercises.name,
        targetSets: workoutPlanExercises.targetSets,
        targetRepsMin: workoutPlanExercises.targetRepsMin,
        targetRepsMax: workoutPlanExercises.targetRepsMax,
        restSeconds: workoutPlanExercises.restSeconds,
      })
      .from(workoutPlanExercises)
      .innerJoin(workoutPlans, eq(workoutPlanExercises.planId, workoutPlans.id))
      .innerJoin(exercises, eq(workoutPlanExercises.exerciseId, exercises.id))
      .where(eq(workoutPlans.userId, userId))
      .orderBy(asc(workoutPlanExercises.orderIndex), asc(workoutPlanExercises.id)),
  ]);

  const byPlan = new Map<string, PlanExercise[]>();
  for (const { planId, ...exercise } of exerciseRows) {
    const list = byPlan.get(planId) ?? [];
    list.push(exercise);
    byPlan.set(planId, list);
  }
  return planRows.map(({ id, name, description }) => ({
    id,
    name,
    description: description ?? "",
    exercises: byPlan.get(id) ?? [],
  }));
}

export async function getExercises(): Promise<ExerciseListItem[]> {
  const userId = await getCurrentUserId();
  const [rows, setCounts, planCounts, bests] = await Promise.all([
    db
      .select()
      .from(exercises)
      .where(eq(exercises.userId, userId))
      .orderBy(asc(exercises.name)),
    db
      .select({ exerciseId: workoutSets.exerciseId, total: count() })
      .from(workoutSets)
      .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(eq(exercises.userId, userId))
      .groupBy(workoutSets.exerciseId),
    db
      .select({
        exerciseId: workoutPlanExercises.exerciseId,
        total: countDistinct(workoutPlanExercises.planId),
      })
      .from(workoutPlanExercises)
      .innerJoin(exercises, eq(workoutPlanExercises.exerciseId, exercises.id))
      .where(eq(exercises.userId, userId))
      .groupBy(workoutPlanExercises.exerciseId),
    getExerciseBests(db, userId),
  ]);
  const setsById = new Map(setCounts.map((row) => [row.exerciseId, row.total]));
  const plansById = new Map(planCounts.map((row) => [row.exerciseId, row.total]));
  return rows.map(({ id, name, muscleGroup, notes }) => ({
    id,
    name,
    muscleGroup,
    notes: notes ?? "",
    setCount: setsById.get(id) ?? 0,
    planCount: plansById.get(id) ?? 0,
    best: bests.get(id) ?? null,
  }));
}

/** Ukończone treningi i dni regeneracji razem, od najnowszych. */
export async function getHistory(limit: number): Promise<History> {
  const userId = await getCurrentUserId();
  const [sessionRows, restRows] = await Promise.all([
    db
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "completed")))
      .orderBy(desc(workoutSessions.date), desc(workoutSessions.startedAt))
      .limit(limit + 1),
    db
      .select({ date: restDays.date })
      .from(restDays)
      .where(eq(restDays.userId, userId))
      .orderBy(desc(restDays.date)),
  ]);

  const setRows =
    sessionRows.length > 0
      ? await db
          .select({
            sessionId: workoutSets.sessionId,
            exerciseId: workoutSets.exerciseId,
            name: exercises.name,
            id: workoutSets.id,
            weightKg: workoutSets.weightKg,
            reps: workoutSets.reps,
            isWarmup: workoutSets.isWarmup,
            isPr: workoutSets.isPr,
          })
          .from(workoutSets)
          .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
          .where(
            and(
              eq(workoutSets.completed, true),
              inArray(
                workoutSets.sessionId,
                sessionRows.map((row) => row.id),
              ),
            ),
          )
          .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber), asc(workoutSets.id))
      : [];

  const sessions = new Map<string, HistorySession>(
    sessionRows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        date: row.date,
        durationMinutes: row.finishedAt
          ? Math.max(0, Math.round((row.finishedAt.getTime() - row.startedAt.getTime()) / 60_000))
          : null,
        notes: row.notes ?? "",
        volumeKg: 0,
        setCount: 0,
        prCount: 0,
        exercises: [],
      },
    ]),
  );
  for (const { sessionId, exerciseId, name, ...set } of setRows) {
    const session = sessions.get(sessionId);
    if (!session) continue;
    if (!set.isWarmup) {
      session.volumeKg += set.weightKg * set.reps;
      session.setCount += 1;
    }
    if (set.isPr) session.prCount += 1;
    const exercise = session.exercises.find((item) => item.exerciseId === exerciseId);
    if (exercise) exercise.sets.push(set);
    else session.exercises.push({ exerciseId, name, sets: [set] });
  }

  const restDates = restRows.map((row) => row.date);
  // Sortowanie jest stabilne, więc treningi z jednego dnia zachowują kolejność.
  const merged: HistoryItem[] = [
    ...[...sessions.values()].map(
      (session): HistoryItem => ({ kind: "session", date: session.date, session }),
    ),
    ...restDates.slice(0, limit + 1).map((date): HistoryItem => ({ kind: "rest", date })),
  ].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

  return { items: merged.slice(0, limit), hasMore: merged.length > limit, restDates };
}

/** Serie robocze na partię mięśni z 7 dni kończących się dziś. */
export async function getWeeklyMuscleSets(today: DateString): Promise<MuscleSets[]> {
  const userId = await getCurrentUserId();
  const sets = count();
  return db
    .select({ muscleGroup: exercises.muscleGroup, sets })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(workoutSessions.status, "completed"),
        gte(workoutSessions.date, addDays(today, -6)),
        lte(workoutSessions.date, today),
        isWorkingSet,
      ),
    )
    .groupBy(exercises.muscleGroup)
    .orderBy(desc(sets), asc(exercises.muscleGroup));
}

/** Lekka lista do wyboru ćwiczenia, bez statystyk. */
export async function getExerciseOptions(): Promise<ExerciseOption[]> {
  const userId = await getCurrentUserId();
  return db
    .select({ id: exercises.id, name: exercises.name, muscleGroup: exercises.muscleGroup })
    .from(exercises)
    .where(eq(exercises.userId, userId))
    .orderBy(asc(exercises.name));
}

export async function isRestDay(date: DateString): Promise<boolean> {
  const userId = await getCurrentUserId();
  const rows = await db
    .select({ id: restDays.id })
    .from(restDays)
    .where(and(eq(restDays.userId, userId), eq(restDays.date, date)));
  return rows.length > 0;
}
