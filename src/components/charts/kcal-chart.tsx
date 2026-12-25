"use client";

import { useMemo } from "react";
import { barY, defineChart, tickY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { formatDayLong, type DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { bandDayTicks, CHART_HEIGHT, CHART_THEME, GRID, TOOLTIP_BASE, valueAxis } from "./chart-base";
import { ChartLegend } from "./chart-legend";
import { describeKcalDay, isKcalDayInRange, type KcalDay } from "./kcal-day";

const IN_RANGE = "var(--heat-3)";
const OUT_OF_RANGE = "color-mix(in srgb, var(--muted-foreground) 55%, var(--card))";
const TARGET = "var(--foreground)";

/** Kalorie dzień po dniu względem celu z danego dnia; dni bez wpisów zostają puste. */
export function KcalChart({ days, today }: { days: readonly KcalDay[]; today: DateString }) {
  const definition = useMemo(() => {
    const dates = days.map((day) => day.date);
    const top = Math.max(...days.map((day) => Math.max(day.kcal, day.target + day.tolerance)));
    const position = { x: "date", key: "date" } as const;
    const bar = { ...position, y: "kcal", radius: { end: 2 }, maxThickness: 24 } as const;
    return defineChart({
      marks: [
        barY(days.filter((day) => day.kcal > 0 && day.date !== today), {
          ...bar,
          id: "kcal",
          fill: (day) => (isKcalDayInRange(day) ? IN_RANGE : OUT_OF_RANGE),
        }),
        barY(days.filter((day) => day.kcal > 0 && day.date === today), {
          ...bar,
          id: "today",
          fill: "transparent",
          stroke: "var(--muted-foreground)",
          strokeWidth: 1,
          strokeDasharray: "3 2",
        }),
        // Odcinki na całą szerokość dnia łączą się w linię, która może zmieniać poziom.
        tickY(days, { ...position, id: "target", y: "target", span: 1, stroke: TARGET, strokeWidth: 1.5 }),
      ],
      scales: {
        x: { scale: scaleBand<string>().domain(dates).padding(0.2), axis: { ticks: bandDayTicks(dates) } },
        y: { scale: scaleLinear().domain([0, top]), nice: true, grid: GRID, axis: valueAxis() },
      },
      theme: CHART_THEME,
      focus: "nearest-x",
      maxFocusDistance: Number.POSITIVE_INFINITY,
      tooltip: {
        ...TOOLTIP_BASE,
        format: ({ datum }) =>
          [
            formatDayLong(datum.date),
            `${formatNumber(datum.kcal)} z ${formatNumber(datum.target)} kcal`,
            describeKcalDay(datum, today),
          ].join("\n"),
      },
    });
  }, [days, today]);

  return (
    <>
      <ChartLegend
        items={[
          { label: "W tolerancji", color: IN_RANGE },
          { label: "Poza tolerancją", color: OUT_OF_RANGE },
          { label: "Cel", color: TARGET, shape: "line" },
          { label: "Dziś, w toku", color: "var(--muted-foreground)", shape: "outline" },
        ]}
      />
      <Chart
        definition={definition}
        ariaLabel="Wykres kalorii dzień po dniu na tle celu"
        initialWidth={560}
        height={CHART_HEIGHT}
      />
    </>
  );
}
