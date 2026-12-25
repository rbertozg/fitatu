import { formatNumber } from "@/lib/format";
import type { DayHabit, HabitMeta, ProgressDay } from "@/lib/progress-queries";

/** „6 z 7 nawyków (86%), pominięte: 1” */
export function describeDay(day: ProgressDay): string {
  const skipped = day.habits.length - day.activeCount;
  if (day.habits.length === 0) return "brak aktywnych nawyków";
  if (day.activeCount === 0) return "dzień pominięty";
  const done = `${day.completedCount} z ${day.activeCount} nawyków (${day.percent}%)`;
  return skipped > 0 ? `${done}, pominięte: ${skipped}` : done;
}

/** Cel nawyku w danym dniu: automatyczne biorą go z celów tego dnia. */
function targetOn(habit: HabitMeta, day: ProgressDay): number {
  if (habit.type === "auto_kcal") return day.goals.dailyKcalTarget;
  if (habit.type === "auto_protein") return day.goals.proteinTargetG;
  return habit.targetValue;
}

/** Wynik jednego nawyku, np. „2 z 2,5 l, niezaliczony”. */
export function describeHabitDay(habit: HabitMeta, state: DayHabit | undefined, day: ProgressDay): string {
  if (!state) return "nie przypadał na ten dzień";
  if (state.skipped) return "pominięty";
  const status = state.done ? "zaliczony" : "niezaliczony";
  if (habit.type === "boolean" || habit.type === "auto_workout") return status;
  const unit = habit.unit ? ` ${habit.unit}` : "";
  return `${formatNumber(state.value, 1)} z ${formatNumber(targetOn(habit, day), 1)}${unit}, ${status}`;
}
