"use client";

import { useMemo } from "react";
import { barY, defineChart, stack } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { formatDayLong, type DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { bandDayTicks, CHART_HEIGHT, CHART_THEME, GRID, TOOLTIP_BASE, valueAxis } from "./chart-base";
import { ChartLegend } from "./chart-legend";

interface MacroGrams {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const SERIES = [
  { field: "proteinG", label: "Białko", color: "var(--protein)" },
  { field: "carbsG", label: "Węglowodany", color: "var(--carbs)" },
  { field: "fatG", label: "Tłuszcz", color: "var(--fat)" },
] as const;
const ORDER = SERIES.map((series) => series.label);

const total = (day: MacroGrams) => day.proteinG + day.carbsG + day.fatG;

/** Gramy makroskładników w słupkach skumulowanych, dzień po dniu. */
export function MacroChart({
  days,
}: {
  days: readonly (MacroGrams & { date: DateString; targets: MacroGrams })[];
}) {
  const definition = useMemo(() => {
    const dates = days.map((day) => day.date);
    const rows = days
      .filter((day) => total(day) > 0)
      .flatMap((day) =>
        SERIES.map(({ field, label, color }) => ({
          id: `${day.date}-${field}`,
          date: day.date,
          macro: label,
          color,
          grams: day[field],
          day,
        })),
      );
    return defineChart({
      marks: [
        barY(rows, {
          id: "macros",
          x: "date",
          y: "grams",
          z: "macro",
          key: "id",
          fill: (row) => row.color,
          // Przerwa w kolorze karty rozdziela segmenty także bez rozróżniania barw.
          stroke: "var(--card)",
          strokeWidth: 1,
          layout: stack({ order: ORDER }),
          maxThickness: 24,
        }),
      ],
      scales: {
        x: { scale: scaleBand<string>().domain(dates).padding(0.15), axis: { ticks: bandDayTicks(dates) } },
        y: {
          scale: scaleLinear().domain([0, Math.max(100, ...days.map(total))]),
          nice: true,
          grid: GRID,
          axis: valueAxis(" g"),
        },
      },
      theme: CHART_THEME,
      focus: "nearest-x",
      maxFocusDistance: Number.POSITIVE_INFINITY,
      tooltip: {
        ...TOOLTIP_BASE,
        format: ({ datum }) =>
          [
            formatDayLong(datum.date),
            ...SERIES.map(
              ({ field, label }) =>
                `${label}: ${formatNumber(datum.day[field])} z ${formatNumber(datum.day.targets[field])} g`,
            ),
          ].join("\n"),
      },
    });
  }, [days]);

  return (
    <>
      <ChartLegend items={SERIES} />
      <Chart
        definition={definition}
        ariaLabel="Wykres gramów białka, węglowodanów i tłuszczu dzień po dniu"
        initialWidth={560}
        height={CHART_HEIGHT}
      />
    </>
  );
}
