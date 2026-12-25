import { diffDays, formatDayShort, isoWeekday, WEEKDAYS_SHORT, type DateString } from "@/lib/date";

const RELATIVE_LABELS: Record<number, string> = { [-1]: "Wczoraj", 0: "Dziś", 1: "Jutro" };

export const relativeDay = (date: DateString, today: DateString): string | undefined =>
  RELATIVE_LABELS[diffDays(today, date)];

/** `Wczoraj` albo `Pt, 18 gru`. */
export const dayLabel = (date: DateString, today: DateString): string =>
  relativeDay(date, today) ?? `${WEEKDAYS_SHORT[isoWeekday(date) - 1]}, ${formatDayShort(date)}`;
