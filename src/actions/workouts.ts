"use server";

import { and, asc, count, eq, gte, inArray, isNull, max, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import {
  exercises,
  restDays,
  workoutPlanExercises,
  workoutPlans,
  workoutSessions,
  workoutSets,
} from "@/db/schema";
import { runAction, UserError, type ActionResult } from "@/lib/action-result";
import { getCurrentUserId } from "@/lib/auth";
import { todayString } from "@/lib/date";
import { epley1Rm } from "@/lib/fitness";
import { plural } from "@/lib/format";
import { dateSchema, idSchema } from "@/lib/validation";
import {
  getExerciseBests,
  getLastPerformances,
  type ExerciseOption,
  type FinishResult,
  type PlanChange,
  type PlanTargets,
  type WorkoutRecord,
} from "@/lib/workout-queries";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const ACTIVE_EXISTS = "Masz już rozpoczęty trening. Zakończ go lub porzuć, zanim zaczniesz nowy.";
const NOT_ACTIVE = "Ten trening nie jest już aktywny. Odśwież stronę.";
const PLAN_NOT_FOUND = "Nie znaleziono planu treningowego.";
const ALREADY_ADDED = "To ćwiczenie jest już w treningu.";

const weightSchema = z
  .number({ error: "Podaj ciężar." })
  .min(0, "Ciężar nie może być ujemny.")
  .max(1000, "Ciężar może wynosić maksymalnie 1000 kg.");
const repsSchema = z
  .number({ error: "Podaj liczbę powtórzeń." })
  .int("Liczba powtórzeń musi być całkowita.")
  .min(0, "Liczba powtórzeń nie może być ujemna.")
  .max(1000, "Liczba powtórzeń może wynosić maksymalnie 1000.");
const setSchema = z
  .object({
    setId: idSchema,
    weightKg: weightSchema,
    reps: repsSchema,
    completed: z.boolean(),
    isWarmup: z.boolean(),
  })
  .refine((set) => !set.completed || set.reps > 0, "Ukończona seria musi mieć co najmniej 1 powtórzenie.");
const notesSchema = z.string().trim().max(2000, "Notatka może mieć maksymalnie 2000 znaków.");
const sessionExerciseSchema = z.object({ sessionId: idSchema, exerciseId: idSchema });

/** Usunięte serie jednego ćwiczenia: wynik usuwania i wejście dla „Cofnij”. */
const removedSetsSchema = z.object({
  sessionId: idSchema,
  exerciseId: idSchema,
  exerciseOrder: z.number().int().min(0).max(1000),
  sets: z
    .array(
      z.object({
        id: idSchema,
        setNumber: z.number().int().min(1).max(1000),
        weightKg: weightSchema,
        reps: repsSchema,
        completed: z.boolean(),
        isWarmup: z.boolean(),
      }),
    )
    .min(1)
    .max(100),
});
export type RemovedSets = z.infer<typeof removedSetsSchema>;

const planTargetsShape = {
  exerciseId: idSchema,
  targetSets: z
    .number({ error: "Podaj liczbę serii." })
    .int("Liczba serii musi być całkowita.")
    .min(1, "Ćwiczenie musi mieć co najmniej 1 serię.")
    .max(20, "Ćwiczenie może mieć maksymalnie 20 serii."),
  targetRepsMin: z
    .number({ error: "Podaj minimalną liczbę powtórzeń." })
    .int("Liczba powtórzeń musi być całkowita.")
    .min(1, "Minimalna liczba powtórzeń to 1.")
    .max(100, "Maksymalna liczba powtórzeń to 100."),
  targetRepsMax: z
    .number({ error: "Podaj maksymalną liczbę powtórzeń." })
    .int("Liczba powtórzeń musi być całkowita.")
    .min(1, "Minimalna liczba powtórzeń to 1.")
    .max(100, "Maksymalna liczba powtórzeń to 100."),
};

/** Wspólne reguły listy ćwiczeń planu, niezależnie od pól pojedynczej pozycji. */
function planListSchema<Item extends z.ZodType<PlanTargets>>(item: Item) {
  return z
    .array(
      item.refine(
        (row) => row.targetRepsMin <= row.targetRepsMax,
        "Minimalna liczba powtórzeń nie może przekraczać maksymalnej.",
      ),
    )
    .max(30, "Plan może mieć maksymalnie 30 ćwiczeń.")
    .refine(
      (rows) => new Set(rows.map((row) => row.exerciseId)).size === rows.length,
      "Każde ćwiczenie może wystąpić w planie tylko raz.",
    );
}

const planExercisesSchema = planListSchema(
  z.object({
    ...planTargetsShape,
    restSeconds: z
      .number()
      .int("Przerwa musi być w pełnych sekundach.")
      .min(5, "Przerwa musi trwać co najmniej 5 sekund.")
      .max(900, "Przerwa może trwać maksymalnie 15 minut.")
      .nullable(),
  }),
);
const NO_EXERCISES = "Dodaj do planu co najmniej jedno ćwiczenie.";

const planSchema = z.object({
  id: idSchema.nullable(),
  name: z
    .string()
    .trim()
    .min(1, "Podaj nazwę planu.")
    .max(80, "Nazwa planu może mieć maksymalnie 80 znaków."),
  description: z.string().trim().max(500, "Opis może mieć maksymalnie 500 znaków."),
  exercises: planExercisesSchema.min(1, NO_EXERCISES),
});

/** Usunięty plan wraz z powiązaniami: wynik usuwania i wejście dla „Cofnij”. */
const deletedPlanSchema = planSchema.extend({
  id: idSchema,
  createdAt: z.date(),
  exercises: planExercisesSchema,
  sessionIds: z.array(idSchema).max(10_000),
});
export type DeletedPlan = z.infer<typeof deletedPlanSchema>;

const exerciseSchema = z.object({
  id: idSchema.nullable(),
  name: z
    .string()
    .trim()
    .min(1, "Podaj nazwę ćwiczenia.")
    .max(100, "Nazwa ćwiczenia może mieć maksymalnie 100 znaków."),
  muscleGroup: z
    .string()
    .trim()
    .min(1, "Wybierz partię mięśniową.")
    .max(50, "Nazwa partii może mieć maksymalnie 50 znaków."),
  notes: z.string().trim().max(500, "Notatka może mieć maksymalnie 500 znaków."),
});

/** Kod SQLSTATE bywa schowany w `cause` (Drizzle opakowuje błędy `pg`). */
function hasSqlState(error: unknown, sqlState: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current instanceof Error; depth++) {
    if ("code" in current && current.code === sqlState) return true;
    current = current.cause;
  }
  return false;
}

async function withSqlStateMessage<T>(
  sqlState: string,
  message: string,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (hasSqlState(error, sqlState)) throw new UserError(message);
    throw error;
  }
}

/** Blokuje wiersz sesji, by równoległe zmiany serii i zakończenie się nie przeplotły. */
async function lockActiveSession(tx: Transaction, userId: string, sessionId: string) {
  const [session] = await tx
    .select()
    .from(workoutSessions)
    .where(
      and(
        eq(workoutSessions.id, sessionId),
        eq(workoutSessions.userId, userId),
        eq(workoutSessions.status, "in_progress"),
      ),
    )
    .for("update");
  if (!session) throw new UserError(NOT_ACTIVE);
  return session;
}

function activeSessionIds(userId: string) {
  return db
    .select({ id: workoutSessions.id })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "in_progress")));
}

async function requireOwnExercises(tx: Transaction, userId: string, exerciseIds: string[]) {
  const rows = await tx
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.userId, userId), inArray(exercises.id, exerciseIds)));
  if (rows.length !== new Set(exerciseIds).size) {
    throw new UserError("Wybrane ćwiczenie nie istnieje już w bazie.");
  }
}

/** Skład treningu w kolejności wykonywania. */
async function sessionExercises(tx: Transaction, sessionId: string) {
  const order = max(workoutSets.exerciseOrder);
  const rows = await tx
    .select({ exerciseId: workoutSets.exerciseId, exerciseOrder: order })
    .from(workoutSets)
    .where(eq(workoutSets.sessionId, sessionId))
    .groupBy(workoutSets.exerciseId)
    .orderBy(asc(order), asc(workoutSets.exerciseId));
  return rows.map((row) => ({ ...row, exerciseOrder: row.exerciseOrder ?? 0 }));
}

/** Robi miejsce na ćwiczenie na pozycji `from`. */
async function shiftExercises(tx: Transaction, sessionId: string, from: number) {
  await tx
    .update(workoutSets)
    .set({ exerciseOrder: sql`${workoutSets.exerciseOrder} + 1` })
    .where(and(eq(workoutSets.sessionId, sessionId), gte(workoutSets.exerciseOrder, from)));
}

/** Robi miejsce na serię na pozycji `from`. */
async function shiftSets(tx: Transaction, sessionId: string, exerciseId: string, from: number) {
  await tx
    .update(workoutSets)
    .set({ setNumber: sql`${workoutSets.setNumber} + 1` })
    .where(
      and(
        eq(workoutSets.sessionId, sessionId),
        eq(workoutSets.exerciseId, exerciseId),
        gte(workoutSets.setNumber, from),
      ),
    );
}

/** Serie startowe nowego ćwiczenia: ostatnie wyniki albo puste. */
async function insertExercise(
  tx: Transaction,
  userId: string,
  target: { sessionId: string; exerciseId: string; exerciseOrder: number; setCount?: number },
) {
  const { setCount, ...position } = target;
  const last = await getLastPerformances(tx, userId, [target.exerciseId]);
  const previous = last.get(target.exerciseId)?.sets ?? [];
  const length = Math.min(20, setCount ?? (previous.length || 3));
  await tx.insert(workoutSets).values(
    Array.from({ length }, (_, index) => ({
      ...(previous[index] ?? previous.at(-1) ?? { weightKg: 0, reps: 0 }),
      ...position,
      setNumber: index + 1,
    })),
  );
}

export async function startWorkout(input: {
  planId: string | null;
}): Promise<ActionResult<{ sessionId: string }>> {
  return runAction(async () => {
    const { planId } = z.object({ planId: idSchema.nullable() }).parse(input);
    const userId = await getCurrentUserId();

    return withSqlStateMessage(UNIQUE_VIOLATION, ACTIVE_EXISTS, () =>
      db.transaction(async (tx) => {
        const [active] = await tx
          .select({ id: workoutSessions.id })
          .from(workoutSessions)
          .where(
            and(eq(workoutSessions.userId, userId), eq(workoutSessions.status, "in_progress")),
          );
        if (active) throw new UserError(ACTIVE_EXISTS);

        let name = "Trening własny";
        if (planId) {
          const [plan] = await tx
            .select({ name: workoutPlans.name })
            .from(workoutPlans)
            .where(and(eq(workoutPlans.id, planId), eq(workoutPlans.userId, userId)));
          if (!plan) throw new UserError(PLAN_NOT_FOUND);
          name = plan.name;
        }

        const [session] = await tx
          .insert(workoutSessions)
          .values({ userId, planId, name, date: todayString() })
          .returning({ id: workoutSessions.id });
        if (!planId) return { sessionId: session.id };

        const planRows = await tx
          .select()
          .from(workoutPlanExercises)
          .where(eq(workoutPlanExercises.planId, planId))
          .orderBy(workoutPlanExercises.orderIndex, workoutPlanExercises.id);
        const uniqueRows = [
          ...new Map(planRows.map((row) => [row.exerciseId, row] as const)).values(),
        ];
        const last = await getLastPerformances(
          tx,
          userId,
          uniqueRows.map((row) => row.exerciseId),
        );
        const sets = uniqueRows.flatMap((row, exerciseOrder) => {
          const previous = last.get(row.exerciseId)?.sets ?? [];
          return Array.from({ length: row.targetSets }, (_, index) => {
            const source = previous[index] ?? previous.at(-1);
            return {
              sessionId: session.id,
              exerciseId: row.exerciseId,
              exerciseOrder,
              setNumber: index + 1,
              weightKg: source?.weightKg ?? 0,
              reps: source?.reps || row.targetRepsMin,
            };
          });
        });
        if (sets.length > 0) await tx.insert(workoutSets).values(sets);
        return { sessionId: session.id };
      }),
    );
  });
}

export async function setRestDay(input: {
  date: string;
  isRestDay: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { date, isRestDay } = z
      .object({ date: dateSchema, isRestDay: z.boolean() })
      .parse(input);
    const userId = await getCurrentUserId();
    if (isRestDay) {
      if (date > todayString()) {
        throw new UserError("Dzień regeneracji można oznaczyć najpóźniej z dzisiejszą datą.");
      }
      await db.insert(restDays).values({ userId, date }).onConflictDoNothing();
    } else {
      await db.delete(restDays).where(and(eq(restDays.userId, userId), eq(restDays.date, date)));
    }
    return null;
  });
}

export async function saveSet(input: {
  setId: string;
  weightKg: number;
  reps: number;
  completed: boolean;
  isWarmup: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { setId, ...values } = setSchema.parse(input);
    const userId = await getCurrentUserId();
    const updated = await db
      .update(workoutSets)
      .set(values)
      .where(
        and(eq(workoutSets.id, setId), inArray(workoutSets.sessionId, activeSessionIds(userId))),
      )
      .returning({ id: workoutSets.id });
    if (updated.length === 0) throw new UserError("Ta seria nie należy już do aktywnego treningu.");
    return null;
  });
}

/** Rozgrzewka trafia za ostatnią rozgrzewkę, seria robocza na koniec. */
export async function addSet(input: {
  /** Nadany w przeglądarce, żeby nową serię dało się wypełniać przed odpowiedzią serwera. */
  setId: string;
  sessionId: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  isWarmup: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { setId, sessionId, exerciseId, ...values } = sessionExerciseSchema
      .extend({
        setId: idSchema,
        weightKg: weightSchema,
        reps: repsSchema,
        isWarmup: z.boolean(),
      })
      .parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      await lockActiveSession(tx, userId, sessionId);
      const rows = await tx
        .select({
          exerciseOrder: workoutSets.exerciseOrder,
          setNumber: workoutSets.setNumber,
          isWarmup: workoutSets.isWarmup,
        })
        .from(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, exerciseId)));
      if (rows.length === 0) throw new UserError("Tego ćwiczenia nie ma już w treningu.");
      const before = values.isWarmup ? rows.filter((row) => row.isWarmup) : rows;
      const setNumber = Math.max(0, ...before.map((row) => row.setNumber)) + 1;
      if (values.isWarmup) await shiftSets(tx, sessionId, exerciseId, setNumber);
      await tx.insert(workoutSets).values({
        ...values,
        id: setId,
        sessionId,
        exerciseId,
        exerciseOrder: rows[0].exerciseOrder,
        setNumber,
      });
    });
    return null;
  });
}

export async function removeSet(input: { setId: string }): Promise<ActionResult<RemovedSets>> {
  return runAction(async () => {
    const { setId } = z.object({ setId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    return db.transaction(async (tx) => {
      const [removed] = await tx
        .delete(workoutSets)
        .where(
          and(eq(workoutSets.id, setId), inArray(workoutSets.sessionId, activeSessionIds(userId))),
        )
        .returning();
      if (!removed) throw new UserError("Tej serii nie ma już w aktywnym treningu.");
      await tx
        .update(workoutSets)
        .set({ setNumber: sql`${workoutSets.setNumber} - 1` })
        .where(
          and(
            eq(workoutSets.sessionId, removed.sessionId),
            eq(workoutSets.exerciseId, removed.exerciseId),
            sql`${workoutSets.setNumber} > ${removed.setNumber}`,
          ),
        );
      const { sessionId, exerciseId, exerciseOrder } = removed;
      return { sessionId, exerciseId, exerciseOrder, sets: [removed] };
    });
  });
}

/** „Cofnij” po usunięciu serii albo całego ćwiczenia z aktywnego treningu. */
export async function restoreSets(input: RemovedSets): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId, exerciseId, exerciseOrder, sets } = removedSetsSchema.parse(input);
    const userId = await getCurrentUserId();
    await withSqlStateMessage(UNIQUE_VIOLATION, "Te serie są już w treningu.", () =>
      db.transaction(async (tx) => {
        await lockActiveSession(tx, userId, sessionId);
        await requireOwnExercises(tx, userId, [exerciseId]);
        const present = (await sessionExercises(tx, sessionId)).find(
          (row) => row.exerciseId === exerciseId,
        );
        if (present) {
          const ascending = [...sets].sort((a, b) => a.setNumber - b.setNumber);
          for (const { setNumber } of ascending) {
            await shiftSets(tx, sessionId, exerciseId, setNumber);
          }
        } else {
          await shiftExercises(tx, sessionId, exerciseOrder);
        }
        await tx.insert(workoutSets).values(
          sets.map((set) => ({
            ...set,
            sessionId,
            exerciseId,
            exerciseOrder: present?.exerciseOrder ?? exerciseOrder,
          })),
        );
      }),
    );
    return null;
  });
}

export async function addSessionExercise(input: {
  sessionId: string;
  exerciseId: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId, exerciseId } = sessionExerciseSchema.parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      await lockActiveSession(tx, userId, sessionId);
      await requireOwnExercises(tx, userId, [exerciseId]);
      const present = await sessionExercises(tx, sessionId);
      if (present.some((row) => row.exerciseId === exerciseId)) throw new UserError(ALREADY_ADDED);
      const exerciseOrder = (present.at(-1)?.exerciseOrder ?? -1) + 1;
      await insertExercise(tx, userId, { sessionId, exerciseId, exerciseOrder });
    });
    return null;
  });
}

/** Zaliczone serie zostają przy starym ćwiczeniu, zamieniana jest tylko reszta. */
export async function swapSessionExercise(input: {
  sessionId: string;
  exerciseId: string;
  newExerciseId: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId, exerciseId, newExerciseId } = sessionExerciseSchema
      .extend({ newExerciseId: idSchema })
      .parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      await lockActiveSession(tx, userId, sessionId);
      await requireOwnExercises(tx, userId, [newExerciseId]);
      const present = await sessionExercises(tx, sessionId);
      const old = present.find((row) => row.exerciseId === exerciseId);
      if (!old) throw new UserError("Tego ćwiczenia nie ma już w treningu.");
      if (present.some((row) => row.exerciseId === newExerciseId)) throw new UserError(ALREADY_ADDED);

      const own = and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, exerciseId));
      const removed = await tx
        .delete(workoutSets)
        .where(and(own, eq(workoutSets.completed, false)))
        .returning({ isWarmup: workoutSets.isWarmup });
      const kept = await tx.$count(workoutSets, own);
      const exerciseOrder = old.exerciseOrder + (kept > 0 ? 1 : 0);
      if (kept > 0) await shiftExercises(tx, sessionId, exerciseOrder);
      await insertExercise(tx, userId, {
        sessionId,
        exerciseId: newExerciseId,
        exerciseOrder,
        setCount: Math.max(1, removed.filter((set) => !set.isWarmup).length),
      });
    });
    return null;
  });
}

/** Pełna kolejność zamiast „przesuń o jeden”, więc szybkie kliknięcia się nie rozjeżdżają. */
export async function reorderSessionExercises(input: {
  sessionId: string;
  exerciseIds: string[];
}): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId, exerciseIds } = z
      .object({ sessionId: idSchema, exerciseIds: z.array(idSchema).max(100) })
      .parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      await lockActiveSession(tx, userId, sessionId);
      const present = await sessionExercises(tx, sessionId);
      const position = (id: string) => {
        const index = exerciseIds.indexOf(id);
        return index === -1 ? exerciseIds.length : index;
      };
      const ordered = [...present].sort((a, b) => position(a.exerciseId) - position(b.exerciseId));
      for (const [index, row] of ordered.entries()) {
        if (row.exerciseOrder === index) continue;
        await tx
          .update(workoutSets)
          .set({ exerciseOrder: index })
          .where(
            and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, row.exerciseId)),
          );
      }
    });
    return null;
  });
}

export async function removeSessionExercise(input: {
  sessionId: string;
  exerciseId: string;
}): Promise<ActionResult<RemovedSets>> {
  return runAction(async () => {
    const { sessionId, exerciseId } = sessionExerciseSchema.parse(input);
    const userId = await getCurrentUserId();
    return db.transaction(async (tx) => {
      await lockActiveSession(tx, userId, sessionId);
      const sets = await tx
        .delete(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, exerciseId)))
        .returning();
      if (sets.length === 0) throw new UserError("Tego ćwiczenia nie ma już w treningu.");
      return { sessionId, exerciseId, exerciseOrder: sets[0].exerciseOrder, sets };
    });
  });
}

export async function saveSessionNotes(input: {
  sessionId: string;
  notes: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId, notes } = z
      .object({ sessionId: idSchema, notes: notesSchema })
      .parse(input);
    const userId = await getCurrentUserId();
    const updated = await db
      .update(workoutSessions)
      .set({ notes: notes || null })
      .where(
        and(
          eq(workoutSessions.id, sessionId),
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "in_progress"),
        ),
      )
      .returning({ id: workoutSessions.id });
    if (updated.length === 0) throw new UserError(NOT_ACTIVE);
    return null;
  });
}

/** Porównuje skład treningu z planem; `null`, gdy nie ma czego aktualizować. */
async function findPlanChange(
  tx: Transaction,
  userId: string,
  planId: string,
  performed: { exerciseId: string; exerciseName: string; sets: { reps: number }[] }[],
): Promise<PlanChange | null> {
  const [plan] = await tx
    .select({ name: workoutPlans.name })
    .from(workoutPlans)
    .where(and(eq(workoutPlans.id, planId), eq(workoutPlans.userId, userId)));
  if (!plan) return null;
  const planned = await tx
    .select({ exerciseId: workoutPlanExercises.exerciseId, exerciseName: exercises.name })
    .from(workoutPlanExercises)
    .innerJoin(exercises, eq(workoutPlanExercises.exerciseId, exercises.id))
    .where(eq(workoutPlanExercises.planId, planId))
    .orderBy(asc(workoutPlanExercises.orderIndex), asc(workoutPlanExercises.id));

  const missingFrom = (
    rows: { exerciseId: string; exerciseName: string }[],
    other: { exerciseId: string }[],
  ) =>
    rows
      .filter((row) => !other.some((item) => item.exerciseId === row.exerciseId))
      .map((row) => row.exerciseName);
  const added = missingFrom(performed, planned);
  const removed = missingFrom(planned, performed);
  if (added.length === 0 && removed.length === 0) return null;
  return {
    planId,
    planName: plan.name,
    added,
    removed,
    exercises: performed.map(({ exerciseId, sets }) => {
      const reps = sets.map((set) => Math.min(100, set.reps));
      return {
        exerciseId,
        targetSets: Math.min(20, Math.max(1, sets.length)),
        targetRepsMin: reps.length > 0 ? Math.min(...reps) : 8,
        targetRepsMax: reps.length > 0 ? Math.max(...reps) : 12,
      };
    }),
  };
}

/** `sets` to wartości wpisane w przeglądarce, które mogły jeszcze nie dotrzeć do bazy. */
export async function finishWorkout(input: {
  sessionId: string;
  notes: string;
  sets: {
    setId: string;
    weightKg: number;
    reps: number;
    completed: boolean;
    isWarmup: boolean;
  }[];
}): Promise<ActionResult<FinishResult>> {
  return runAction(async () => {
    const parsed = z
      .object({ sessionId: idSchema, notes: notesSchema, sets: z.array(setSchema).max(600) })
      .parse(input);
    const userId = await getCurrentUserId();

    return db.transaction(async (tx) => {
      const session = await lockActiveSession(tx, userId, parsed.sessionId);
      const rows = await tx
        .select({
          id: workoutSets.id,
          exerciseId: workoutSets.exerciseId,
          exerciseName: exercises.name,
          weightKg: workoutSets.weightKg,
          reps: workoutSets.reps,
          completed: workoutSets.completed,
          isWarmup: workoutSets.isWarmup,
        })
        .from(workoutSets)
        .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
        .where(eq(workoutSets.sessionId, session.id))
        .orderBy(workoutSets.exerciseOrder, workoutSets.setNumber, workoutSets.id);

      const typed = new Map(parsed.sets.map(({ setId, ...values }) => [setId, values]));
      const finalSets = rows.map((row) => ({ ...row, ...typed.get(row.id) }));
      const done = finalSets.filter((set) => set.completed && set.reps > 0);
      if (done.length === 0) {
        throw new UserError("Zalicz co najmniej jedną serię, aby zakończyć trening.");
      }

      // Zwykle puste: serie są zapisywane na bieżąco przy opuszczeniu pola.
      const stored = new Map(rows.map((row) => [row.id, row]));
      for (const { id, weightKg, reps, completed, isWarmup } of done) {
        const row = stored.get(id);
        if (
          row?.weightKg === weightKg &&
          row.reps === reps &&
          row.completed &&
          row.isWarmup === isWarmup
        ) {
          continue;
        }
        await tx
          .update(workoutSets)
          .set({ weightKg, reps, completed, isWarmup })
          .where(eq(workoutSets.id, id));
      }
      const doneIds = new Set(done.map((set) => set.id));
      const droppedIds = rows.filter((row) => !doneIds.has(row.id)).map((row) => row.id);
      if (droppedIds.length > 0) {
        await tx.delete(workoutSets).where(inArray(workoutSets.id, droppedIds));
      }

      // Wyniki liczą tylko serie robocze, a skład treningu wszystkie ćwiczenia z listy:
      // pominięte dziś ćwiczenie nie ma wypaść z planu.
      const working = done.filter((set) => !set.isWarmup);
      const byExercise = new Map(rows.map((row) => [row.exerciseId, [] as typeof done]));
      for (const set of working) byExercise.get(set.exerciseId)?.push(set);
      const history = await getExerciseBests(tx, userId, [...byExercise.keys()]);
      const records: WorkoutRecord[] = [];
      const recordIds: string[] = [];
      for (const [exerciseId, sets] of byExercise) {
        const previous = history.get(exerciseId);
        if (!previous || sets.length === 0) continue;
        const best1Rm = sets.reduce((best, set) =>
          epley1Rm(set.weightKg, set.reps) > epley1Rm(best.weightKg, best.reps) ? set : best,
        );
        const heaviest = sets.reduce((best, set) => (set.weightKg > best.weightKg ? set : best));
        const record =
          epley1Rm(best1Rm.weightKg, best1Rm.reps) > previous.best1RmKg
            ? best1Rm
            : heaviest.weightKg > previous.maxWeightKg
              ? heaviest
              : null;
        if (!record) continue;
        recordIds.push(record.id);
        records.push({
          exerciseName: record.exerciseName,
          weightKg: record.weightKg,
          reps: record.reps,
          est1RmKg: epley1Rm(record.weightKg, record.reps),
          previous,
        });
      }
      if (recordIds.length > 0) {
        await tx.update(workoutSets).set({ isPr: true }).where(inArray(workoutSets.id, recordIds));
      }

      const names = new Map(rows.map((row) => [row.exerciseId, row.exerciseName]));
      const planChange = session.planId
        ? await findPlanChange(
            tx,
            userId,
            session.planId,
            [...byExercise].map(([exerciseId, sets]) => ({
              exerciseId,
              exerciseName: names.get(exerciseId) ?? "",
              sets,
            })),
          )
        : null;

      const finishedAt = new Date();
      await tx
        .update(workoutSessions)
        .set({ status: "completed", finishedAt, notes: parsed.notes || null })
        .where(eq(workoutSessions.id, session.id));

      return {
        name: session.name,
        volumeKg: working.reduce((sum, set) => sum + set.weightKg * set.reps, 0),
        setCount: working.length,
        durationMinutes: Math.max(
          0,
          Math.round((finishedAt.getTime() - session.startedAt.getTime()) / 60_000),
        ),
        records,
        planChange,
      };
    });
  });
}

/** Ustawia skład planu jak w treningu; ćwiczenia, które już w nim były, zachowują cele. */
export async function applyPlanChange(input: {
  planId: string;
  exercises: PlanTargets[];
}): Promise<ActionResult> {
  return runAction(async () => {
    const { planId, exercises: rows } = z
      .object({
        planId: idSchema,
        exercises: planListSchema(z.object(planTargetsShape)).min(1, NO_EXERCISES),
      })
      .parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      const [plan] = await tx
        .select({ id: workoutPlans.id })
        .from(workoutPlans)
        .where(and(eq(workoutPlans.id, planId), eq(workoutPlans.userId, userId)))
        .for("update");
      if (!plan) throw new UserError(PLAN_NOT_FOUND);
      await requireOwnExercises(
        tx,
        userId,
        rows.map((row) => row.exerciseId),
      );
      const current = await tx
        .delete(workoutPlanExercises)
        .where(eq(workoutPlanExercises.planId, planId))
        .returning();
      await tx.insert(workoutPlanExercises).values(
        rows.map((row, orderIndex) => ({
          ...row,
          ...current.find((item) => item.exerciseId === row.exerciseId),
          planId,
          orderIndex,
        })),
      );
    });
    return null;
  });
}

export async function abandonWorkout(input: { sessionId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId } = z.object({ sessionId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    const deleted = await db
      .delete(workoutSessions)
      .where(
        and(
          eq(workoutSessions.id, sessionId),
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "in_progress"),
        ),
      )
      .returning({ id: workoutSessions.id });
    if (deleted.length === 0) throw new UserError(NOT_ACTIVE);
    return null;
  });
}

export async function deleteSession(input: { sessionId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { sessionId } = z.object({ sessionId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    const deleted = await db
      .delete(workoutSessions)
      .where(
        and(
          eq(workoutSessions.id, sessionId),
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "completed"),
        ),
      )
      .returning({ id: workoutSessions.id });
    if (deleted.length === 0) throw new UserError("Nie znaleziono tego treningu w historii.");
    return null;
  });
}

export async function savePlan(input: {
  id: string | null;
  name: string;
  description: string;
  exercises: {
    exerciseId: string;
    targetSets: number;
    targetRepsMin: number;
    targetRepsMax: number;
    restSeconds: number | null;
  }[];
}): Promise<ActionResult<{ planId: string }>> {
  return runAction(async () => {
    const plan = planSchema.parse(input);
    const userId = await getCurrentUserId();
    const values = { name: plan.name, description: plan.description || null };

    return db.transaction(async (tx) => {
      const [saved] = plan.id
        ? await tx
            .update(workoutPlans)
            .set(values)
            .where(and(eq(workoutPlans.id, plan.id), eq(workoutPlans.userId, userId)))
            .returning({ id: workoutPlans.id })
        : await tx
            .insert(workoutPlans)
            .values({ ...values, userId })
            .returning({ id: workoutPlans.id });
      if (!saved) throw new UserError(PLAN_NOT_FOUND);

      await requireOwnExercises(
        tx,
        userId,
        plan.exercises.map((item) => item.exerciseId),
      );
      await tx.delete(workoutPlanExercises).where(eq(workoutPlanExercises.planId, saved.id));
      await tx
        .insert(workoutPlanExercises)
        .values(plan.exercises.map((item, orderIndex) => ({ ...item, planId: saved.id, orderIndex })));
      return { planId: saved.id };
    });
  });
}

export async function duplicatePlan(input: {
  planId: string;
}): Promise<ActionResult<{ planId: string; name: string }>> {
  return runAction(async () => {
    const { planId } = z.object({ planId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    return db.transaction(async (tx) => {
      const [source] = await tx
        .select()
        .from(workoutPlans)
        .where(and(eq(workoutPlans.id, planId), eq(workoutPlans.userId, userId)));
      if (!source) throw new UserError(PLAN_NOT_FOUND);
      const name = `${source.name.slice(0, 72)} (kopia)`;
      const [copy] = await tx
        .insert(workoutPlans)
        .values({ userId, name, description: source.description })
        .returning({ id: workoutPlans.id });
      const items = await tx
        .select({
          exerciseId: workoutPlanExercises.exerciseId,
          targetSets: workoutPlanExercises.targetSets,
          targetRepsMin: workoutPlanExercises.targetRepsMin,
          targetRepsMax: workoutPlanExercises.targetRepsMax,
          restSeconds: workoutPlanExercises.restSeconds,
          orderIndex: workoutPlanExercises.orderIndex,
        })
        .from(workoutPlanExercises)
        .where(eq(workoutPlanExercises.planId, planId));
      if (items.length > 0) {
        await tx
          .insert(workoutPlanExercises)
          .values(items.map((item) => ({ ...item, planId: copy.id })));
      }
      return { planId: copy.id, name };
    });
  });
}

/** Zwraca wszystko, co znika lub traci powiązanie, żeby „Cofnij” odtworzyło stan sprzed usunięcia. */
export async function deletePlan(input: { planId: string }): Promise<ActionResult<DeletedPlan>> {
  return runAction(async () => {
    const { planId } = z.object({ planId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    return db.transaction(async (tx) => {
      const own = and(eq(workoutPlans.id, planId), eq(workoutPlans.userId, userId));
      const [plan] = await tx.select().from(workoutPlans).where(own).for("update");
      if (!plan) throw new UserError(PLAN_NOT_FOUND);
      const items = await tx
        .select({
          exerciseId: workoutPlanExercises.exerciseId,
          targetSets: workoutPlanExercises.targetSets,
          targetRepsMin: workoutPlanExercises.targetRepsMin,
          targetRepsMax: workoutPlanExercises.targetRepsMax,
          restSeconds: workoutPlanExercises.restSeconds,
        })
        .from(workoutPlanExercises)
        .where(eq(workoutPlanExercises.planId, planId))
        .orderBy(asc(workoutPlanExercises.orderIndex), asc(workoutPlanExercises.id));
      const sessions = await tx
        .select({ id: workoutSessions.id })
        .from(workoutSessions)
        .where(and(eq(workoutSessions.planId, planId), eq(workoutSessions.userId, userId)));
      await tx.delete(workoutPlans).where(own);
      return {
        id: plan.id,
        name: plan.name,
        description: plan.description ?? "",
        createdAt: plan.createdAt,
        exercises: items,
        sessionIds: sessions.map((session) => session.id),
      };
    });
  });
}

export async function restorePlan(input: DeletedPlan): Promise<ActionResult> {
  return runAction(async () => {
    const plan = deletedPlanSchema.parse(input);
    const userId = await getCurrentUserId();
    await withSqlStateMessage(UNIQUE_VIOLATION, "Ten plan już istnieje.", () =>
      db.transaction(async (tx) => {
        await tx.insert(workoutPlans).values({
          id: plan.id,
          userId,
          name: plan.name,
          description: plan.description || null,
          createdAt: plan.createdAt,
        });
        if (plan.exercises.length > 0) {
          await requireOwnExercises(
            tx,
            userId,
            plan.exercises.map((item) => item.exerciseId),
          );
          await tx
            .insert(workoutPlanExercises)
            .values(plan.exercises.map((item, orderIndex) => ({ ...item, planId: plan.id, orderIndex })));
        }
        if (plan.sessionIds.length > 0) {
          await tx
            .update(workoutSessions)
            .set({ planId: plan.id })
            .where(
              and(
                inArray(workoutSessions.id, plan.sessionIds),
                eq(workoutSessions.userId, userId),
                isNull(workoutSessions.planId),
              ),
            );
        }
      }),
    );
    return null;
  });
}

export async function saveExercise(input: {
  id: string | null;
  name: string;
  muscleGroup: string;
  notes: string;
}): Promise<ActionResult<ExerciseOption>> {
  return runAction(async () => {
    const { id, name, muscleGroup, notes } = exerciseSchema.parse(input);
    const userId = await getCurrentUserId();
    const duplicateMessage = `Ćwiczenie „${name}” już istnieje w bazie.`;
    const values = { name, muscleGroup, notes: notes || null };

    // Indeks w bazie rozróżnia wielkość liter, a użytkownik zwykle nie.
    const [duplicate] = await db
      .select({ id: exercises.id })
      .from(exercises)
      .where(
        and(
          eq(exercises.userId, userId),
          sql`lower(${exercises.name}) = lower(${name})`,
          id ? ne(exercises.id, id) : undefined,
        ),
      )
      .limit(1);
    if (duplicate) throw new UserError(duplicateMessage);

    return withSqlStateMessage(UNIQUE_VIOLATION, duplicateMessage, async () => {
      const returned = {
        id: exercises.id,
        name: exercises.name,
        muscleGroup: exercises.muscleGroup,
      };
      const [saved] = id
        ? await db
            .update(exercises)
            .set(values)
            .where(and(eq(exercises.id, id), eq(exercises.userId, userId)))
            .returning(returned)
        : await db.insert(exercises).values({ ...values, userId }).returning(returned);
      if (!saved) throw new UserError("Nie znaleziono ćwiczenia.");
      return saved;
    });
  });
}

export async function deleteExercise(input: { exerciseId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { exerciseId } = z.object({ exerciseId: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    const own = and(eq(exercises.id, exerciseId), eq(exercises.userId, userId));

    const [usage] = await db
      .select({ sets: count(workoutSets.id) })
      .from(exercises)
      .leftJoin(workoutSets, eq(workoutSets.exerciseId, exercises.id))
      .where(own)
      .groupBy(exercises.id);
    if (!usage) throw new UserError("Nie znaleziono ćwiczenia.");
    if (usage.sets > 0) {
      throw new UserError(
        `Nie można usunąć ćwiczenia: ma ${usage.sets} ${plural(usage.sets, "zapisaną serię", "zapisane serie", "zapisanych serii")} w treningach.`,
      );
    }
    await withSqlStateMessage(
      FOREIGN_KEY_VIOLATION,
      "Nie można usunąć ćwiczenia, które ma zapisane serie w treningach.",
      () => db.delete(exercises).where(own),
    );
    return null;
  });
}
