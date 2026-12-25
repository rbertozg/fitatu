import { and, asc, between, count, countDistinct, desc, eq, sum } from "drizzle-orm";
import { db } from "@/db";
import {
  bodyMetrics,
  exercises,
  foodLogs,
  workoutPlanExercises,
  workoutPlans,
  workoutSessions,
  type MealType,
} from "@/db/schema";
import { getCurrentUserId } from "./auth";
import { startOfWeek, type DateString } from "./date";

export interface MealTotal {
  mealType: MealType;
  kcal: number;
  entries: number;
}

export interface DashboardPlan {
  id: string;
  name: string;
  exercises: { name: string; sets: number; repsMin: number; repsMax: number }[];
}

export interface DashboardWorkout {
  active: { name: string; date: DateString } | null;
  completedToday: { id: string; name: string }[];
  plans: DashboardPlan[];
  /** Plan następny w kolejności po ostatnio ukończonym. */
  suggestedPlanId: string | null;
  trainingDaysThisWeek: number;
}

export interface LatestWeight {
  date: DateString;
  weightKg: number;
}

export async function getMealTotals(date: DateString): Promise<MealTotal[]> {
  const userId = await getCurrentUserId();
  return db
    .select({
      mealType: foodLogs.mealType,
      kcal: sum(foodLogs.kcal).mapWith(Number),
      entries: count(),
    })
    .from(foodLogs)
    .where(and(eq(foodLogs.userId, userId), eq(foodLogs.date, date)))
    .groupBy(foodLogs.mealType);
}

export async function getLatestWeight(): Promise<LatestWeight | null> {
  const userId = await getCurrentUserId();
  const [row] = await db
    .select({ date: bodyMetrics.date, weightKg: bodyMetrics.weightKg })
    .from(bodyMetrics)
    .where(eq(bodyMetrics.userId, userId))
    .orderBy(desc(bodyMetrics.date))
    .limit(1);
  return row ?? null;
}

async function getActiveWorkout() {
  const userId = await getCurrentUserId();
  const [row] = await db
    .select({ name: workoutSessions.name, date: workoutSessions.date })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "in_progress")))
    .limit(1);
  return row ?? null;
}

export async function getActiveWorkoutName(): Promise<string | null> {
  return (await getActiveWorkout())?.name ?? null;
}

async function getDashboardPlans(): Promise<DashboardPlan[]> {
  const userId = await getCurrentUserId();
  const rows = await db
    .select({
      id: workoutPlans.id,
      name: workoutPlans.name,
      exercise: exercises.name,
      sets: workoutPlanExercises.targetSets,
      repsMin: workoutPlanExercises.targetRepsMin,
      repsMax: workoutPlanExercises.targetRepsMax,
    })
    .from(workoutPlans)
    .leftJoin(workoutPlanExercises, eq(workoutPlanExercises.planId, workoutPlans.id))
    .leftJoin(exercises, eq(exercises.id, workoutPlanExercises.exerciseId))
    .where(eq(workoutPlans.userId, userId))
    .orderBy(asc(workoutPlans.createdAt), asc(workoutPlans.name), asc(workoutPlanExercises.orderIndex));

  const plans = new Map<string, DashboardPlan>();
  for (const { id, name, exercise, sets, repsMin, repsMax } of rows) {
    const plan = plans.get(id) ?? { id, name, exercises: [] };
    plans.set(id, plan);
    if (exercise !== null && sets !== null && repsMin !== null && repsMax !== null) {
      plan.exercises.push({ name: exercise, sets, repsMin, repsMax });
    }
  }
  return [...plans.values()];
}

export async function getDashboardWorkout(today: DateString): Promise<DashboardWorkout> {
  const userId = await getCurrentUserId();
  const ownCompleted = and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "completed"));
  const [active, completedToday, plans, lastRows, weekRows] = await Promise.all([
    getActiveWorkout(),
    db
      .select({ id: workoutSessions.id, name: workoutSessions.name })
      .from(workoutSessions)
      .where(and(ownCompleted, eq(workoutSessions.date, today)))
      .orderBy(asc(workoutSessions.startedAt)),
    getDashboardPlans(),
    db
      .select({ planId: workoutSessions.planId })
      .from(workoutSessions)
      .where(ownCompleted)
      .orderBy(desc(workoutSessions.date), desc(workoutSessions.startedAt))
      .limit(1),
    db
      .select({ days: countDistinct(workoutSessions.date) })
      .from(workoutSessions)
      .where(and(ownCompleted, between(workoutSessions.date, startOfWeek(today), today))),
  ]);

  const lastIndex = plans.findIndex((plan) => plan.id === lastRows[0]?.planId);
  return {
    active,
    completedToday,
    plans,
    suggestedPlanId: plans.length > 0 ? plans[(lastIndex + 1) % plans.length].id : null,
    trainingDaysThisWeek: weekRows[0]?.days ?? 0,
  };
}
