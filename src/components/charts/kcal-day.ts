import type { DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";

export interface KcalDay {
  date: DateString;
  kcal: number;
  /** Cel i tolerancja z tego dnia. */
  target: number;
  tolerance: number;
}

export const isKcalDayInRange = ({ kcal, target, tolerance }: KcalDay) => Math.abs(kcal - target) <= tolerance;

/** Wynik dnia słowami, żeby kolor słupka nie był jedynym nośnikiem informacji. */
export function describeKcalDay(day: KcalDay, today: DateString): string {
  if (day.kcal === 0) return "brak wpisów";
  if (day.date === today) return "dzień w toku";
  const difference = Math.round(day.kcal - day.target);
  if (difference === 0) return "dokładnie w celu";
  const amount = `${formatNumber(Math.abs(difference))} kcal ${difference > 0 ? "powyżej" : "poniżej"} celu`;
  return isKcalDayInRange(day) ? `${amount}, w tolerancji` : amount;
}
