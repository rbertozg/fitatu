"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyMetrics, goalHistory, userSettings } from "@/db/schema";
import { runAction, UserError, type ActionResult } from "@/lib/action-result";
import { getCurrentUserId } from "@/lib/auth";
import { clearHistory } from "@/lib/backup";
import { DEFAULT_SETTINGS, type Goals } from "@/lib/daily-summary";
import { todayString } from "@/lib/date";
import { dateSchema } from "@/lib/validation";

const wholeNumber = (label: string, min: number, maximum: number) =>
  z
    .number({ error: `${label}: podaj liczbę.` })
    .int(`${label}: podaj liczbę całkowitą.`)
    .min(min, `${label}: minimum to ${min}.`)
    .max(maximum, `${label}: maksimum to ${maximum}.`);

const settingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Podaj nazwę wyświetlaną.")
    .max(60, "Nazwa może mieć do 60 znaków."),
  dailyKcalTarget: wholeNumber("Kalorie", 1, 20_000),
  proteinTargetG: wholeNumber("Białko", 1, 2_000),
  carbsTargetG: wholeNumber("Węglowodany", 1, 2_000),
  fatTargetG: wholeNumber("Tłuszcz", 1, 2_000),
  kcalTolerance: wholeNumber("Tolerancja kalorii", 0, 2_000),
  weeklyWorkoutTarget: wholeNumber("Treningi w tygodniu", 1, 14),
});

/** Początek obowiązywania celów sprzed pierwszej zmiany. */
const BEGINNING = "1970-01-01";

export type SettingsInput = z.input<typeof settingsSchema>;

const weightSchema = z.object({
  date: dateSchema,
  weightKg: z
    .number({ error: "Podaj masę ciała." })
    .min(20, "Masa ciała musi wynosić co najmniej 20 kg.")
    .max(400, "Masa ciała może wynosić maksymalnie 400 kg."),
});

const pickGoals = (values: Goals): Goals => ({
  dailyKcalTarget: values.dailyKcalTarget,
  proteinTargetG: values.proteinTargetG,
  carbsTargetG: values.carbsTargetG,
  fatTargetG: values.fatTargetG,
  kcalTolerance: values.kcalTolerance,
});

/** Nowe cele obowiązują od dziś; wcześniejsze dni zachowują stare. */
export async function saveSettings(input: SettingsInput): Promise<ActionResult> {
  return runAction(async () => {
    const values = settingsSchema.parse(input);
    const userId = await getCurrentUserId();
    await db.transaction(async (tx) => {
      const [previous = DEFAULT_SETTINGS] = await tx
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .for("update");
      await tx
        .insert(userSettings)
        .values({ ...values, userId })
        .onConflictDoUpdate({ target: userSettings.userId, set: values });

      const before = pickGoals(previous);
      const after = pickGoals(values);
      if (JSON.stringify(before) === JSON.stringify(after)) return;
      if ((await tx.$count(goalHistory, eq(goalHistory.userId, userId))) === 0) {
        await tx.insert(goalHistory).values({ ...before, userId, effectiveFrom: BEGINNING });
      }
      await tx
        .insert(goalHistory)
        .values({ ...after, userId, effectiveFrom: todayString() })
        .onConflictDoUpdate({ target: [goalHistory.userId, goalHistory.effectiveFrom], set: after });
    });
    return null;
  });
}

export async function clearAllHistory(): Promise<ActionResult> {
  return runAction(async () => {
    await clearHistory(await getCurrentUserId());
    return null;
  });
}

/** Jeden pomiar na dzień: ponowny zapis nadpisuje wartość. */
export async function saveBodyWeight(input: {
  date: string;
  weightKg: number;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { date, weightKg } = weightSchema.parse(input);
    if (date > todayString()) throw new UserError("Nie można dodać pomiaru z przyszłości.");
    const userId = await getCurrentUserId();
    await db
      .insert(bodyMetrics)
      .values({ userId, date, weightKg })
      .onConflictDoUpdate({
        target: [bodyMetrics.userId, bodyMetrics.date],
        set: { weightKg },
      });
    return null;
  });
}

export async function deleteBodyWeight(date: string): Promise<ActionResult> {
  return runAction(async () => {
    const day = dateSchema.parse(date);
    const userId = await getCurrentUserId();
    const deleted = await db
      .delete(bodyMetrics)
      .where(and(eq(bodyMetrics.userId, userId), eq(bodyMetrics.date, day)))
      .returning({ id: bodyMetrics.id });
    if (deleted.length === 0) throw new UserError("Nie ma pomiaru z tego dnia.");
    return null;
  });
}
