import { addDays, diffDays, type DateString } from "@/lib/date";
import type { WeightEntry } from "@/lib/progress-queries";

export interface TrendPoint {
  date: DateString;
  trend: number;
  /** Pomiar z tego dnia; `null`, gdy wartość dnia powstała z interpolacji. */
  weightKg: number | null;
}

/** Waga nowego pomiaru w trendzie: im mniejsza, tym spokojniejsza linia. */
const SMOOTHING = 0.1;
/** Tempo liczymy z ostatnich 4 tygodni trendu, a z krótszej historii od tygodnia wzwyż. */
const PACE_DAYS = 28;

/**
 * Trend masy ciała dzień po dniu: brakujące dni uzupełnia interpolacja liniowa,
 * a potem `T += 0,1 × (W − T)` od pierwszego pomiaru. Wejście rosnąco po dacie.
 */
export function buildWeightTrend(entries: readonly WeightEntry[]): TrendPoint[] {
  if (entries.length === 0) return [];
  let trend = entries[0].weightKg;
  const points: TrendPoint[] = [{ date: entries[0].date, trend, weightKg: trend }];
  for (let i = 1; i < entries.length; i += 1) {
    const from = entries[i - 1];
    const to = entries[i];
    const gap = diffDays(from.date, to.date);
    for (let step = 1; step <= gap; step += 1) {
      const weight = from.weightKg + ((to.weightKg - from.weightKg) * step) / gap;
      trend += SMOOTHING * (weight - trend);
      points.push({
        date: addDays(from.date, step),
        trend,
        weightKg: step === gap ? to.weightKg : null,
      });
    }
  }
  return points;
}

/** Zmiana trendu w kg na tydzień; `null`, gdy historia jest krótsza niż tydzień. */
export function weeklyPace(points: readonly TrendPoint[]): number | null {
  const days = Math.min(PACE_DAYS, points.length - 1);
  if (days < 7) return null;
  return ((points[points.length - 1].trend - points[points.length - 1 - days].trend) / days) * 7;
}
