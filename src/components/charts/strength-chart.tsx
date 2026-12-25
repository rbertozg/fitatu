"use client";

import { useMemo } from "react";
import { defineChart, dot, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { formatDayLong, toUtcDate } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { StrengthPoint } from "@/lib/progress-queries";
import { CHART_HEIGHT, CHART_THEME, dayAxis, GRID, paddedDomain, TOOLTIP_BASE, valueAxis } from "./chart-base";
import { ChartLegend } from "./chart-legend";

const SERIES = [
  { field: "best1Rm", label: "Szacowany 1RM", color: "var(--chart-1)" },
  { field: "maxWeight", label: "Największy ciężar", color: "var(--chart-2)" },
] as const;

/** Progresja ćwiczenia, jeden punkt na trening. Wymaga co najmniej jednego treningu. */
export function StrengthChart({
  points,
  exerciseName,
}: {
  points: readonly StrengthPoint[];
  exerciseName: string;
}) {
  const definition = useMemo(() => {
    const rows = points.map((point) => ({ ...point, day: toUtcDate(point.date) }));
    const axis = dayAxis(points[0].date, points[points.length - 1].date);
    return defineChart({
      marks: SERIES.flatMap(({ field, color }) => [
        lineY(rows, { id: `${field}-line`, x: "day", y: field, key: "sessionId", stroke: color, strokeWidth: 2 }),
        dot(rows, {
          id: `${field}-points`,
          x: "day",
          y: field,
          key: "sessionId",
          // Gęsta seria zlałaby się w jeden pas.
          r: rows.length > 60 ? 1.5 : 3,
          fill: color,
        }),
      ]),
      scales: {
        x: { scale: scaleUtc().domain(axis.domain), axis: { ticks: axis.ticks } },
        y: {
          scale: scaleLinear().domain(
            paddedDomain(points.flatMap((point) => [point.best1Rm, point.maxWeight]), 2.5),
          ),
          nice: true,
          grid: GRID,
          axis: valueAxis(" kg", 1),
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
            `Szacowany 1RM: ${formatNumber(datum.best1Rm, 1)} kg`,
            `z serii ${formatNumber(datum.bestSet.weightKg, 2)} kg × ${datum.bestSet.reps}`,
            `Największy ciężar: ${formatNumber(datum.maxWeight, 2)} kg`,
          ].join("\n"),
      },
    });
  }, [points]);

  return (
    <>
      <ChartLegend items={SERIES.map(({ label, color }) => ({ label, color, shape: "line" as const }))} />
      <Chart
        definition={definition}
        ariaLabel={`Wykres progresji siłowej: ${exerciseName}`}
        initialWidth={1100}
        height={CHART_HEIGHT + 20}
      />
    </>
  );
}
