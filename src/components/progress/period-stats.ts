import type { Goals } from "@/lib/daily-summary";
import type { ProgressDay } from "@/lib/progress-queries";

/** Statystyki „z 30 dni” liczą pełne dni, bez trwającego dzisiejszego. */
export const RECENT_DAYS = 30;

/** Ten sam próg co w nawyku „białko w celu”. */
export const PROTEIN_MIN_RATIO = 0.9;

export interface PeriodStats {
  /** Dni z wpisami w dzienniku; tylko z nich liczą się średnie. */
  loggedDays: number;
  average: Pick<ProgressDay, "kcal" | "proteinG" | "carbsG" | "fatG">;
  /** Średnie cele z tych samych dni. */
  averageGoals: Goals;
  kcalInRange: number;
  proteinInRange: number;
  trainingDays: number;
  /** Suma nawyków wykonanych i przypadających w okresie. */
  habitsDone: number;
  habitsDue: number;
}

export function isLogged(day: ProgressDay): boolean {
  return day.kcal > 0;
}

export function isKcalInRange({ kcal, goals }: ProgressDay): boolean {
  return Math.abs(kcal - goals.dailyKcalTarget) <= goals.kcalTolerance;
}

function averageOf<T>(items: readonly T[], pick: (item: T) => number): number {
  return items.length === 0 ? 0 : items.reduce((sum, item) => sum + pick(item), 0) / items.length;
}

export function summarizePeriod(days: readonly ProgressDay[]): PeriodStats {
  const logged = days.filter(isLogged);
  return {
    loggedDays: logged.length,
    average: {
      kcal: averageOf(logged, (day) => day.kcal),
      proteinG: averageOf(logged, (day) => day.proteinG),
      carbsG: averageOf(logged, (day) => day.carbsG),
      fatG: averageOf(logged, (day) => day.fatG),
    },
    averageGoals: {
      dailyKcalTarget: averageOf(logged, (day) => day.goals.dailyKcalTarget),
      kcalTolerance: averageOf(logged, (day) => day.goals.kcalTolerance),
      proteinTargetG: averageOf(logged, (day) => day.goals.proteinTargetG),
      carbsTargetG: averageOf(logged, (day) => day.goals.carbsTargetG),
      fatTargetG: averageOf(logged, (day) => day.goals.fatTargetG),
    },
    kcalInRange: logged.filter(isKcalInRange).length,
    proteinInRange: logged.filter(
      ({ proteinG, goals }) => proteinG >= goals.proteinTargetG * PROTEIN_MIN_RATIO,
    ).length,
    trainingDays: days.filter((day) => day.hasWorkout).length,
    habitsDone: days.reduce((sum, day) => sum + day.completedCount, 0),
    habitsDue: days.reduce((sum, day) => sum + day.activeCount, 0),
  };
}
