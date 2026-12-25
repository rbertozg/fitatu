/** Dzień kalendarzowy w strefie lokalnej, zawsze `YYYY-MM-DD`. */
export type DateString = string;

export const WEEKDAYS_SHORT = ["Pn", "Wt", "Śr", "Cz", "Pt", "Sb", "Nd"] as const;
export const WEEKDAYS_LONG = [
  "poniedziałek",
  "wtorek",
  "środa",
  "czwartek",
  "piątek",
  "sobota",
  "niedziela",
] as const;
export const MONTHS_SHORT = [
  "sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru",
] as const;
const MONTHS_GENITIVE = [
  "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
  "lipca", "sierpnia", "września", "października", "listopada", "grudnia",
] as const;

const pad = (value: number) => String(value).padStart(2, "0");

export function toDateString(value: Date): DateString {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/** Wołaj na serwerze i przekazuj do klienta w propsach (brak różnic hydratacji). */
export function todayString(): DateString {
  return toDateString(new Date());
}

export function isDateString(value: unknown): value is DateString {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// Arytmetyka na UTC: string → UTC → string, więc zmiana czasu nie przesuwa dnia.
/** Data w UTC odpowiadająca danemu dniowi, do skal czasu na wykresach. */
export function toUtcDate(date: DateString): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function addDays(date: DateString, amount: number): DateString {
  const value = toUtcDate(date);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function diffDays(from: DateString, to: DateString): number {
  return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / 86_400_000);
}

/** ISO: 1 = poniedziałek … 7 = niedziela. */
export function isoWeekday(date: DateString): number {
  return toUtcDate(date).getUTCDay() || 7;
}

export function startOfWeek(date: DateString): DateString {
  return addDays(date, 1 - isoWeekday(date));
}

export function eachDay(from: DateString, to: DateString): DateString[] {
  const length = diffDays(from, to) + 1;
  return Array.from({ length: Math.max(0, length) }, (_, i) => addDays(from, i));
}

/** `24 gru` */
export function formatDayShort(date: DateString): string {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

/** `czwartek, 24 grudnia 2026` */
export function formatDayLong(date: DateString): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${WEEKDAYS_LONG[isoWeekday(date) - 1]}, ${day} ${MONTHS_GENITIVE[month - 1]} ${year}`;
}
