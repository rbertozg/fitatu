import { tooltip } from "@tanstack/charts/tooltip";
import { portal } from "@tanstack/charts/tooltip/portal";
import { addDays, diffDays, formatDayShort, MONTHS_SHORT, toUtcDate, type DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";

export const CHART_THEME = { muted: "var(--muted-foreground)", foreground: "var(--foreground)" };
export const GRID = { stroke: "var(--border)", strokeOpacity: 0.7, strokeWidth: 1 };
export const CHART_HEIGHT = 240;

/** Wspólna konfiguracja dymka; każdy wykres dodaje własne `format`. */
export const TOOLTIP_BASE = {
  use: tooltip,
  portal,
  sticky: false,
  className: "pulse-chart-tooltip",
} as const;

const fromUtcDate = (value: Date): DateString => value.toISOString().slice(0, 10);

/** Pierwsze dni miesięcy z zakresu, co `step` miesięcy. */
function monthStarts(from: DateString, to: DateString, step: number): DateString[] {
  const starts: DateString[] = [];
  let [year, month] = from.split("-").map(Number);
  for (;;) {
    const date = `${year}-${String(month).padStart(2, "0")}-01`;
    if (date > to) return starts;
    if (date >= from && (month - 1) % step === 0) starts.push(date);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
}

/** Oś czasu: równe kroki w dniach, a przy długim zakresie początki miesięcy. */
export function dayAxis(first: DateString, last: DateString) {
  // Pojedynczy dzień potrzebuje niezerowej dziedziny.
  const from = first === last ? addDays(first, -1) : first;
  const to = first === last ? addDays(last, 1) : last;
  const span = diffDays(from, to);
  const domain = [toUtcDate(from), toUtcDate(to)] as const;

  if (span > 120) {
    const step = [1, 2, 3, 6, 12].find((months) => span / (months * 30.4) <= 7) ?? 12;
    return {
      domain,
      ticks: {
        values: monthStarts(from, to, step).map(toUtcDate),
        // Styczeń niesie rok, żeby długi zakres dało się umiejscowić.
        format: (value: Date) => {
          const [year, month] = fromUtcDate(value).split("-").map(Number);
          return month === 1 ? String(year) : MONTHS_SHORT[month - 1];
        },
      },
    };
  }

  const step = Math.max(1, Math.ceil(span / 5));
  const count = Math.floor(span / step) + 1;
  return {
    domain,
    ticks: {
      // Licząc od końca, żeby najnowszy dzień zawsze miał etykietę.
      values: Array.from({ length: count }, (_, i) => toUtcDate(addDays(to, -i * step))).reverse(),
      format: (value: Date) => formatDayShort(fromUtcDate(value)),
    },
  };
}

/** Oś dni w skali pasmowej: co piąty dzień licząc od końca, by dziś miało etykietę. */
export function bandDayTicks(dates: readonly DateString[]) {
  return {
    values: dates.filter((_, index) => (dates.length - 1 - index) % 5 === 0),
    size: 0,
    format: formatDayShort,
  };
}

/** Oś wartości bez linii i kresek; prowadzi sama siatka. */
export function valueAxis(unit = "", decimals = 0) {
  return {
    line: false,
    ticks: {
      size: 0,
      padding: 8,
      spacing: 40,
      format: (value: number) => `${formatNumber(value, decimals)}${unit}`,
    },
  } as const;
}

/** Dziedzina dopasowana do danych (nie od zera), z marginesem z obu stron. */
export function paddedDomain(values: readonly number[], minPadding: number): [number, number] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = Math.max(minPadding, (high - low) * 0.1);
  return [Math.max(0, low - padding), high + padding];
}
