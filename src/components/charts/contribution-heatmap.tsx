"use client";

import { useMemo, useRef, useState } from "react";
import { cell, defineChart, tickY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { diffDays, formatDayLong, isoWeekday, MONTHS_SHORT, startOfWeek, WEEKDAYS_SHORT } from "@/lib/date";
import type { DateString } from "@/lib/date";
import type { HeatmapLevel } from "@/lib/daily-summary";
import { cn } from "@/lib/utils";
import { TOOLTIP_BASE } from "./chart-base";

export interface HeatmapDay {
  date: DateString;
  level: HeatmapLevel;
  /** Druga linia dymka, np. „6 z 8 nawyków (75%)”. */
  detail: string;
  /** Dzień celowo pominięty: rysowany z kreską, nie jak niewykonany. */
  skipped?: boolean;
}

interface HeatmapCell extends HeatmapDay {
  week: string;
  weekday: string;
}

const LEVEL_COLORS = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];
const LEVELS: readonly HeatmapLevel[] = [0, 1, 2, 3, 4];
const SKIP_COLOR = "#9198a1";
const MARGIN = { top: 26, right: 2, bottom: 2, left: 2 };
/** Kolumny to tygodnie, więc strzałki w bok przesuwają o 7 dni. */
const KEY_STEPS: Readonly<Record<string, number>> = {
  ArrowUp: -1,
  ArrowDown: 1,
  ArrowLeft: -7,
  ArrowRight: 7,
  Home: Number.NEGATIVE_INFINITY,
  End: Number.POSITIVE_INFINITY,
};

/** Pierwszy tydzień każdego miesiąca; etykiety bliższe niż 3 kolumny odpadają. */
function monthTicks(cells: readonly HeatmapCell[]): Map<string, string> {
  const ticks = new Map<string, string>();
  let lastMonth = "";
  let lastWeek = -3;
  for (const { date, week } of cells) {
    const month = date.slice(0, 7);
    if (month === lastMonth) continue;
    const isFirstCell = lastMonth === "";
    lastMonth = month;
    // Urwany pierwszy miesiąc zderzyłby się z kolejną etykietą.
    if (isFirstCell && Number(date.slice(8)) > 14) continue;
    if (Number(week) - lastWeek < 3) continue;
    lastWeek = Number(week);
    ticks.set(week, MONTHS_SHORT[Number(month.slice(5)) - 1]);
  }
  return ticks;
}

function Legend({ withSkipped }: { withSkipped: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {withSkipped && (
        <span className="flex items-center gap-1.5">
          <span className="grid size-3 place-items-center rounded-[2px] border">
            <span className="h-0.5 w-1.5" style={{ backgroundColor: SKIP_COLOR }} />
          </span>
          Pominięty
        </span>
      )}
      <span className="flex items-center gap-1">
        <span className="mr-1">Mniej</span>
        {LEVELS.map((level) => (
          <span
            key={level}
            className="size-3 rounded-[2px] border border-border"
            style={{ backgroundColor: LEVEL_COLORS[level] }}
          />
        ))}
        <span className="ml-1">Więcej</span>
      </span>
    </div>
  );
}

/**
 * Kalendarz kontrybucji à la GitHub: kolumny to tygodnie, wiersze Pn–Nd.
 * Na desktopie mieści cały rok; na wąskim ekranie komórki zachowują czytelną
 * wielkość, a starsze tygodnie są po przewinięciu w lewo.
 */
export function ContributionHeatmap({
  days,
  selectedDate = null,
  onSelect,
  className,
  ariaLabel = "Heatmapa nawyków z ostatniego roku",
}: {
  /** Kolejne dni rosnąco. */
  days: readonly HeatmapDay[];
  selectedDate?: DateString | null;
  onSelect?: (date: DateString) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  /** Dzień wskazany klawiaturą; `null`, gdy heatmapa nie ma fokusu z klawiatury. */
  const [cursor, setCursor] = useState<number | null>(null);
  const cursorDay = cursor === null ? undefined : days[cursor];
  const markedDate = cursorDay?.date ?? selectedDate;

  const { definition, weekCount } = useMemo(() => {
    const origin = days.length > 0 ? startOfWeek(days[0].date) : "";
    const cells: HeatmapCell[] = days.map((day) => ({
      ...day,
      week: String(Math.floor(diffDays(origin, day.date) / 7)),
      weekday: WEEKDAYS_SHORT[isoWeekday(day.date) - 1],
    }));
    const count = cells.length > 0 ? Number(cells[cells.length - 1].week) + 1 : 1;
    const weeks = Array.from({ length: count }, (_, index) => String(index));
    const months = monthTicks(cells);
    const position = { x: "week", y: "weekday", key: "date" } as const;

    return {
      weekCount: count,
      definition: defineChart({
        marks: [
          ...LEVELS.map((level) =>
            cell(
              cells.filter((item) => item.level === level),
              {
                ...position,
                id: `level-${level}`,
                fill: LEVEL_COLORS[level],
                stroke: level === 0 ? "#30363d" : LEVEL_COLORS[level],
                strokeWidth: level === 0 ? 0.75 : 0,
                radius: 2,
              },
            ),
          ),
          tickY(
            cells.filter((item) => item.skipped),
            { ...position, id: "skipped", span: 0.4, stroke: SKIP_COLOR, strokeWidth: 2 },
          ),
          cell(
            cells.filter((item) => item.date === markedDate),
            { ...position, id: "selected", fill: "transparent", stroke: "#e6edf3", strokeWidth: 2, radius: 2 },
          ),
        ],
        scales: {
          x: {
            scale: scaleBand<string>().domain(weeks).paddingInner(0.18),
            side: "top",
            axis: {
              line: false,
              ticks: {
                values: [...months.keys()],
                size: 0,
                padding: 6,
                format: (week) => months.get(week) ?? "",
              },
              tickLabels: { thin: false, fontSize: 11, anchor: "start" },
            },
          },
          y: { scale: scaleBand<string>().domain(WEEKDAYS_SHORT).paddingInner(0.18), axis: false },
        },
        margin: MARGIN,
        theme: { muted: "#9198a1", foreground: "#e6edf3" },
        focusRing: false,
        // Klawiaturę obsługuje opakowanie: strzałki poruszają się po kalendarzu.
        keyboard: false,
        tooltip: {
          ...TOOLTIP_BASE,
          format: (point) => `${formatDayLong(point.datum.date)}\n${point.datum.detail}`,
        },
      }),
    };
  }, [days, markedDate]);

  function moveCursor(next: number) {
    const index = Math.min(days.length - 1, Math.max(0, next));
    setCursor(index);
    const element = scroller.current;
    // W kontenerze `rtl` zero oznacza prawy koniec, a starsze tygodnie są na minusie.
    if (element) {
      element.scrollLeft = (index / (days.length - 1) - 1) * (element.scrollWidth - element.clientWidth);
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const current = cursor ?? days.length - 1;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect?.(days[current].date);
      return;
    }
    const step = KEY_STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    moveCursor(current + step);
  }

  const current = days[cursor ?? days.length - 1];
  const keyboardProps = onSelect && {
    role: "slider",
    tabIndex: 0,
    "aria-label": `${ariaLabel}. Strzałki wybierają dzień, Enter go otwiera.`,
    "aria-valuemin": 1,
    "aria-valuemax": days.length,
    "aria-valuenow": (cursor ?? days.length - 1) + 1,
    "aria-valuetext": `${formatDayLong(current.date)}: ${current.detail}`,
    onKeyDown,
    onFocus: (event: React.FocusEvent) => {
      if (event.currentTarget.matches(":focus-visible")) setCursor((value) => value ?? days.length - 1);
    },
    onBlur: () => setCursor(null),
  };

  return (
    <div className={className}>
      <div
        className="flex gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
        {...keyboardProps}
      >
        <div
          aria-hidden
          className="grid grid-rows-7 items-center text-[11px] text-muted-foreground"
          style={{ paddingTop: MARGIN.top, paddingBottom: MARGIN.bottom }}
        >
          {WEEKDAYS_SHORT.map((label, index) => (
            <span key={label}>{index % 2 === 0 && index < 5 ? label : ""}</span>
          ))}
        </div>
        {/* `rtl` ustawia przewinięcie na najnowszych tygodniach od pierwszego kadru. */}
        <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto [direction:rtl]">
          <div className={cn("min-w-[1180px] [direction:ltr] lg:min-w-0", onSelect && "cursor-pointer")}>
            <Chart
              definition={definition}
              ariaLabel={ariaLabel}
              initialWidth={1100}
              aspectRatio={weekCount / 8.3}
              onSelect={(point) => {
                if (point) onSelect?.(point.datum.date);
              }}
            />
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-xs text-foreground tabular-nums" aria-hidden>
          {cursorDay && `${formatDayLong(cursorDay.date)}: ${cursorDay.detail}`}
        </p>
        <Legend withSkipped={days.some((day) => day.skipped)} />
      </div>
    </div>
  );
}
