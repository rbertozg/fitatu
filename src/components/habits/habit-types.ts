import type { HabitType } from "@/db/schema";

export type AutoHabitType = Extract<HabitType, `auto_${string}`>;

export const HABIT_TYPE_LABELS: Readonly<Record<HabitType, string>> = {
  boolean: "Odhaczany",
  number: "Z liczbą",
  auto_kcal: "Kalorie w celu",
  auto_protein: "Białko w celu",
  auto_workout: "Trening lub regeneracja",
};

/** Kiedy nawyk zalicza się sam, czyli skąd bierze się wynik bez wpisywania. */
export const AUTO_HABIT_SOURCE: Readonly<Record<AutoHabitType, string>> = {
  auto_kcal: "Gdy kalorie z dziennika mieszczą się w celu z ustawień, z uwzględnieniem tolerancji.",
  auto_protein: "Gdy w dzienniku jest co najmniej 90% dziennego celu białka.",
  auto_workout: "Gdy tego dnia ukończysz trening albo oznaczysz dzień regeneracji.",
};

export const AUTO_HABIT_TYPES = Object.keys(AUTO_HABIT_SOURCE) as AutoHabitType[];

export function isAutoHabit(type: HabitType): type is AutoHabitType {
  return type.startsWith("auto_");
}

/** Krok przycisków +/−, dobrany do skali celu. */
export function habitStep(target: number): number {
  if (target >= 1000) return 500;
  if (target >= 100) return 10;
  if (target >= 10) return 5;
  if (target >= 5) return 0.5;
  return target > 1 ? 0.25 : 1;
}
