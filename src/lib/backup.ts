import { asc, eq, inArray } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import {
  bodyMetrics,
  exercises,
  foodLogs,
  goalHistory,
  habitLogs,
  habits,
  mealTemplateItems,
  mealTemplates,
  products,
  restDays,
  userSettings,
  workoutPlanExercises,
  workoutPlans,
  workoutSessions,
  workoutSets,
} from "@/db/schema";
import { todayString } from "./date";
import { dateSchema } from "./validation";

const BACKUP_VERSION = 2;
const CHUNK_SIZE = 500;

// W JSON-ie znaczniki czasu są tekstem, stąd konwersja na `Date`.
const { createInsertSchema } = createSchemaFactory({ coerce: { date: true } });

/** Kolumny z wartością domyślną są opcjonalne, więc starsze pliki też się wczytają. */
const backupSchema = z.object({
  app: z.literal("pulse", { error: "To nie jest kopia zapasowa Pulse." }),
  version: z
    .number({ error: "Plik nie ma numeru wersji." })
    .int()
    .max(BACKUP_VERSION, "Kopia pochodzi z nowszej wersji Pulse. Najpierw zaktualizuj aplikację."),
  data: z.object({
    userSettings: z.array(createInsertSchema(userSettings)).max(1),
    goalHistory: z.array(createInsertSchema(goalHistory, { effectiveFrom: dateSchema })).default([]),
    products: z.array(createInsertSchema(products)),
    foodLogs: z.array(createInsertSchema(foodLogs, { date: dateSchema })),
    mealTemplates: z.array(createInsertSchema(mealTemplates)),
    mealTemplateItems: z.array(createInsertSchema(mealTemplateItems)),
    exercises: z.array(createInsertSchema(exercises)),
    workoutPlans: z.array(createInsertSchema(workoutPlans)),
    workoutPlanExercises: z.array(createInsertSchema(workoutPlanExercises)),
    workoutSessions: z.array(createInsertSchema(workoutSessions, { date: dateSchema })),
    workoutSets: z.array(createInsertSchema(workoutSets)),
    restDays: z.array(createInsertSchema(restDays, { date: dateSchema })),
    habits: z.array(createInsertSchema(habits, { createdDate: dateSchema })),
    habitLogs: z.array(createInsertSchema(habitLogs, { date: dateSchema })),
    bodyMetrics: z.array(createInsertSchema(bodyMetrics, { date: dateSchema })),
  }),
});

export type Backup = z.output<typeof backupSchema>;

/** Rzuca `ZodError`, gdy plik nie jest poprawną kopią. */
export function parseBackup(input: unknown): Backup {
  return backupSchema.parse(input);
}

/** Spójny obraz wszystkich tabel z jednej transakcji tylko do odczytu. */
export async function createBackup(userId: string) {
  const data = await db.transaction(
    async (tx) => {
      const ownTemplates = tx.select({ id: mealTemplates.id }).from(mealTemplates).where(eq(mealTemplates.userId, userId));
      const ownPlans = tx.select({ id: workoutPlans.id }).from(workoutPlans).where(eq(workoutPlans.userId, userId));
      const ownSessions = tx.select({ id: workoutSessions.id }).from(workoutSessions).where(eq(workoutSessions.userId, userId));
      return {
        userSettings: await tx.select().from(userSettings).where(eq(userSettings.userId, userId)),
        goalHistory: await tx.select().from(goalHistory).where(eq(goalHistory.userId, userId)).orderBy(asc(goalHistory.effectiveFrom)),
        products: await tx.select().from(products).where(eq(products.userId, userId)).orderBy(asc(products.name)),
        foodLogs: await tx.select().from(foodLogs).where(eq(foodLogs.userId, userId)).orderBy(asc(foodLogs.date), asc(foodLogs.createdAt)),
        mealTemplates: await tx.select().from(mealTemplates).where(eq(mealTemplates.userId, userId)),
        mealTemplateItems: await tx.select().from(mealTemplateItems).where(inArray(mealTemplateItems.templateId, ownTemplates)),
        exercises: await tx.select().from(exercises).where(eq(exercises.userId, userId)).orderBy(asc(exercises.name)),
        workoutPlans: await tx.select().from(workoutPlans).where(eq(workoutPlans.userId, userId)),
        workoutPlanExercises: await tx.select().from(workoutPlanExercises).where(inArray(workoutPlanExercises.planId, ownPlans)),
        workoutSessions: await tx.select().from(workoutSessions).where(eq(workoutSessions.userId, userId)).orderBy(asc(workoutSessions.startedAt)),
        workoutSets: await tx.select().from(workoutSets).where(inArray(workoutSets.sessionId, ownSessions)),
        restDays: await tx.select().from(restDays).where(eq(restDays.userId, userId)).orderBy(asc(restDays.date)),
        habits: await tx.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.sortOrder)),
        habitLogs: await tx.select().from(habitLogs).where(eq(habitLogs.userId, userId)).orderBy(asc(habitLogs.date)),
        bodyMetrics: await tx.select().from(bodyMetrics).where(eq(bodyMetrics.userId, userId)).orderBy(asc(bodyMetrics.date)),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  return { app: "pulse", version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Dni, treningi i pomiary. Serie znikają kaskadowo razem z sesjami. */
async function deleteHistory(tx: Transaction, userId: string) {
  for (const table of [workoutSessions, foodLogs, habitLogs, restDays, bodyMetrics, goalHistory]) {
    await tx.delete(table).where(eq(table.userId, userId));
  }
}

async function insertAll<Row>(rows: readonly Row[], insert: (chunk: Row[]) => Promise<unknown>) {
  for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
    await insert(rows.slice(start, start + CHUNK_SIZE));
  }
}

/** Zastępuje wszystkie dane użytkownika. Błąd w dowolnym wierszu cofa całość. */
export async function restoreBackup(userId: string, { data }: Backup): Promise<void> {
  const owned = <Row extends { userId: string }>(rows: readonly Row[]) => rows.map((row) => ({ ...row, userId }));
  await db.transaction(async (tx) => {
    await deleteHistory(tx, userId);
    for (const table of [workoutPlans, exercises, mealTemplates, products, habits, userSettings]) {
      await tx.delete(table).where(eq(table.userId, userId));
    }
    // Kolejność wynika z kluczy obcych.
    await insertAll(owned(data.userSettings), (rows) => tx.insert(userSettings).values(rows));
    await insertAll(owned(data.goalHistory), (rows) => tx.insert(goalHistory).values(rows));
    await insertAll(owned(data.products), (rows) => tx.insert(products).values(rows));
    await insertAll(owned(data.foodLogs), (rows) => tx.insert(foodLogs).values(rows));
    await insertAll(owned(data.mealTemplates), (rows) => tx.insert(mealTemplates).values(rows));
    await insertAll(data.mealTemplateItems, (rows) => tx.insert(mealTemplateItems).values(rows));
    await insertAll(owned(data.exercises), (rows) => tx.insert(exercises).values(rows));
    await insertAll(owned(data.workoutPlans), (rows) => tx.insert(workoutPlans).values(rows));
    await insertAll(data.workoutPlanExercises, (rows) => tx.insert(workoutPlanExercises).values(rows));
    await insertAll(owned(data.workoutSessions), (rows) => tx.insert(workoutSessions).values(rows));
    await insertAll(data.workoutSets, (rows) => tx.insert(workoutSets).values(rows));
    await insertAll(owned(data.restDays), (rows) => tx.insert(restDays).values(rows));
    await insertAll(owned(data.habits), (rows) => tx.insert(habits).values(rows));
    await insertAll(owned(data.habitLogs), (rows) => tx.insert(habitLogs).values(rows));
    await insertAll(owned(data.bodyMetrics), (rows) => tx.insert(bodyMetrics).values(rows));
  });
}

/** Czyści historię, a zostawia ustawienia, produkty, posiłki, ćwiczenia, plany i nawyki. */
export async function clearHistory(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await deleteHistory(tx, userId);
    // Inaczej dni sprzed wyczyszczenia liczyłyby się jako niezaliczone.
    await tx.update(habits).set({ createdDate: todayString() }).where(eq(habits.userId, userId));
  });
}
