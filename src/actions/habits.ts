"use server";

import { and, asc, count, eq, inArray, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { HABIT_ICONS } from "@/components/habits/habit-icon";
import { isAutoHabit } from "@/components/habits/habit-types";
import { db, type Database, type Transaction } from "@/db";
import { habitLogs, habits, habitTypeEnum, type Habit } from "@/db/schema";
import { runAction, UserError, type ActionResult } from "@/lib/action-result";
import { getCurrentUserId } from "@/lib/auth";
import { isHabitActiveOn } from "@/lib/daily-summary";
import { addDays, type DateString, eachDay, todayString } from "@/lib/date";
import { dateSchema, idSchema } from "@/lib/validation";

const habitValueSchema = z.object({
  habitId: idSchema,
  date: dateSchema,
  value: z
    .number({ error: "Podaj wartość." })
    .min(0, "Wartość nie może być ujemna.")
    .max(1_000_000, "Wartość jest zbyt duża."),
});

const habitsSkippedSchema = z.object({
  habitIds: z.array(idSchema).min(1, "Tego dnia nie ma nawyków do pominięcia.").max(200),
  date: dateSchema,
  skipped: z.boolean({ error: "Nieprawidłowe oznaczenie dnia." }),
});

const habitFieldsSchema = z
  .object({
    name: z.string().trim().min(1, "Podaj nazwę nawyku.").max(80, "Nazwa może mieć do 80 znaków."),
    icon: z.string().refine((icon) => Object.hasOwn(HABIT_ICONS, icon), "Nieznana ikona."),
    type: z.enum(habitTypeEnum.enumValues, { error: "Nieprawidłowy typ nawyku." }),
    targetValue: z
      .number({ error: "Podaj cel." })
      .positive("Cel musi być większy od zera.")
      .max(1_000_000, "Cel jest zbyt duży."),
    unit: z.string().trim().max(20, "Jednostka może mieć do 20 znaków.").nullable(),
    activeDays: z
      .array(z.number().int().min(1).max(7), { error: "Wybierz dni tygodnia." })
      .min(1, "Wybierz co najmniej jeden dzień tygodnia.")
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  })
  .transform((fields) =>
    // Cel i jednostka mają znaczenie tylko dla nawyków liczbowych.
    fields.type === "number"
      ? { ...fields, unit: fields.unit || null }
      : { ...fields, targetValue: 1, unit: null },
  );

export type HabitFieldsInput = z.input<typeof habitFieldsSchema>;

async function requireHabit(
  executor: Database | Transaction,
  userId: string,
  habitId: string,
): Promise<Habit> {
  const [habit] = await executor
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
  if (!habit) throw new UserError("Nie znaleziono nawyku.");
  return habit;
}

function requireEditableDay(habit: Habit, date: DateString): void {
  if (date > todayString()) throw new UserError("Nie można uzupełniać przyszłych dni.");
  if (!isHabitActiveOn(habit, date)) throw new UserError("Nawyk nie jest aktywny tego dnia.");
}

/** Zapis wartości cofa też ewentualne pominięcie dnia. */
export async function setHabitValue(input: {
  habitId: string;
  date: string;
  value: number;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { habitId, date, value } = habitValueSchema.parse(input);
    const userId = await getCurrentUserId();
    const habit = await requireHabit(db, userId, habitId);
    if (isAutoHabit(habit.type)) throw new UserError("Ten nawyk zalicza się automatycznie.");
    requireEditableDay(habit, date);
    if (habit.type === "boolean" && value !== 0 && value !== 1) {
      throw new UserError("Ten nawyk przyjmuje tylko „tak” albo „nie”.");
    }
    const completed = value >= habit.targetValue;
    await db
      .insert(habitLogs)
      .values({ userId, habitId, date, value, completed, skipped: false })
      .onConflictDoUpdate({
        target: [habitLogs.habitId, habitLogs.date],
        set: { value, completed, skipped: false },
      });
    return null;
  });
}

/** Oznacza dzień jako pominięty albo to cofa, także dla nawyków automatycznych. */
export async function setHabitSkipped({ habitId, date, skipped }: {
  habitId: string;
  date: string;
  skipped: boolean;
}): Promise<ActionResult> {
  return setHabitsSkipped({ habitIds: [habitId], date, skipped });
}

/**
 * Pominięcie kilku nawyków naraz, np. całego dnia choroby. Wpisane wcześniej
 * wartości zostają, więc cofnięcie pominięcia je przywraca.
 */
export async function setHabitsSkipped(input: {
  habitIds: string[];
  date: string;
  skipped: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { habitIds, date, skipped } = habitsSkippedSchema.parse(input);
    const ids = [...new Set(habitIds)];
    const userId = await getCurrentUserId();
    const rows = await db
      .select()
      .from(habits)
      .where(and(eq(habits.userId, userId), inArray(habits.id, ids)));
    if (rows.length !== ids.length) throw new UserError("Nie znaleziono nawyku.");
    for (const habit of rows) requireEditableDay(habit, date);
    await db
      .insert(habitLogs)
      .values(ids.map((habitId) => ({ userId, habitId, date, skipped })))
      .onConflictDoUpdate({ target: [habitLogs.habitId, habitLogs.date], set: { skipped } });
    return null;
  });
}

export async function createHabit(input: HabitFieldsInput): Promise<ActionResult> {
  return runAction(async () => {
    const fields = habitFieldsSchema.parse(input);
    const userId = await getCurrentUserId();
    const [last] = await db
      .select({ sortOrder: max(habits.sortOrder) })
      .from(habits)
      .where(eq(habits.userId, userId));
    await db.insert(habits).values({
      ...fields,
      userId,
      sortOrder: (last?.sortOrder ?? -1) + 1,
      createdDate: todayString(),
    });
    return null;
  });
}

export async function updateHabit(
  habitId: string,
  input: HabitFieldsInput,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = idSchema.parse(habitId);
    const fields = habitFieldsSchema.parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      const habit = await requireHabit(tx, userId, id);
      if (habit.type !== fields.type) {
        const [logs] = await tx
          .select({ total: count() })
          .from(habitLogs)
          .where(and(eq(habitLogs.habitId, id), eq(habitLogs.userId, userId)));
        if (logs.total > 0) {
          throw new UserError("Nawyk ma już historię, więc nie można zmienić jego typu.");
        }
      }
      // Zapisane dni zachowują własne `completed`, nowy cel działa od kolejnych zapisów.
      await tx
        .update(habits)
        .set(fields)
        .where(and(eq(habits.id, id), eq(habits.userId, userId)));
    });
    return null;
  });
}

export async function moveHabit(
  habitId: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  return runAction(async () => {
    const id = idSchema.parse(habitId);
    const step = z.enum(["up", "down"]).parse(direction) === "up" ? -1 : 1;
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: habits.id, sortOrder: habits.sortOrder })
        .from(habits)
        .where(and(eq(habits.userId, userId), isNull(habits.archivedDate)))
        .orderBy(asc(habits.sortOrder), asc(habits.id))
        .for("update");
      const from = rows.findIndex((row) => row.id === id);
      if (from === -1) throw new UserError("Nie znaleziono nawyku.");
      const to = from + step;
      if (to < 0 || to >= rows.length) return;
      const reordered = [...rows];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      for (const [sortOrder, row] of reordered.entries()) {
        if (row.sortOrder === sortOrder) continue;
        await tx
          .update(habits)
          .set({ sortOrder })
          .where(and(eq(habits.id, row.id), eq(habits.userId, userId)));
      }
    });
    return null;
  });
}

export async function setHabitArchived(
  habitId: string,
  archived: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = idSchema.parse(habitId);
    const archive = z.boolean().parse(archived);
    const today = todayString();
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      const { archivedDate } = await requireHabit(tx, userId, id);
      if (archive === (archivedDate !== null)) return;
      await tx
        .update(habits)
        .set({ archivedDate: archive ? today : null })
        .where(and(eq(habits.id, id), eq(habits.userId, userId)));
      if (archivedDate === null) return;
      // Bez tego dni spędzone w archiwum liczyłyby się po przywróceniu jako niezaliczone.
      const gap = eachDay(archivedDate, addDays(today, -1));
      for (let start = 0; start < gap.length; start += 500) {
        await tx
          .insert(habitLogs)
          .values(gap.slice(start, start + 500).map((date) => ({ userId, habitId: id, date, skipped: true })))
          .onConflictDoUpdate({ target: [habitLogs.habitId, habitLogs.date], set: { skipped: true } });
      }
    });
    return null;
  });
}

/** Usuwa nawyk razem z całą historią (kaskada w bazie). */
export async function deleteHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    const id = idSchema.parse(habitId);
    const userId = await getCurrentUserId();
    const deleted = await db
      .delete(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .returning({ id: habits.id });
    if (deleted.length === 0) throw new UserError("Nie znaleziono nawyku.");
    return null;
  });
}
