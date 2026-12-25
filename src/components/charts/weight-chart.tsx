"use client";

import { useMemo } from "react";
import { defineChart, dot, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";
import { formatDayLong, toUtcDate, type DateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { CHART_THEME, dayAxis, GRID, paddedDomain, TOOLTIP_BASE, valueAxis } from "./chart-base";
import { ChartLegend } from "./chart-legend";

const TREND = "var(--chart-2)";
const RAW = "color-mix(in srgb, var(--muted-foreground) 70%, var(--card))";

interface WeightChartPoint {
  date: DateString;
  trend: number;
  weightKg: number | null;
}

/**
 * Trend masy ciała na tle pomiarów. Wymaga co najmniej jednego punktu, rosnąco po dacie.
 * Wypełnia wysokość rodzica (`flex` w kolumnie), więc karta nie zostaje z pustym dołem.
 */
export function WeightChart({ points, lastDate }: { points: readonly WeightChartPoint[]; lastDate: DateString }) {
  const definition = useMemo(() => {
    const rows = points.map((point) => ({ ...point, day: toUtcDate(point.date) }));
    const axis = dayAxis(points[0].date, lastDate);
    const values = points.flatMap(({ trend, weightKg }) => (weightKg === null ? [trend] : [trend, weightKg]));
    return defineChart({
      marks: [
        dot(rows.filter((row) => row.weightKg !== null), {
          id: "raw",
          x: "day",
          y: "weightKg",
          key: "date",
          r: rows.length > 120 ? 2 : 3,
          fill: RAW,
        }),
        lineY(rows, { id: "trend", x: "day", y: "trend", key: "date", stroke: TREND, strokeWidth: 2.5 }),
        // Pojedynczy punkt nie tworzy linii.
        ...(rows.length === 1
          ? [dot(rows, { id: "trend-start", x: "day", y: "trend", key: "date", r: 4, fill: TREND })]
          : []),
      ],
      scales: {
        x: { scale: scaleUtc().domain(axis.domain), axis: { ticks: axis.ticks } },
        y: {
          scale: scaleLinear().domain(paddedDomain(values, 0.5)),
          nice: true,
          grid: GRID,
          axis: valueAxis("", 1),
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
            `Trend: ${formatNumber(datum.trend, 1)} kg`,
            datum.weightKg === null ? "Bez pomiaru tego dnia" : `Pomiar: ${formatNumber(datum.weightKg, 1)} kg`,
          ].join("\n"),
      },
    });
  }, [points, lastDate]);

  return (
    <>
      <ChartLegend
        items={[
          { label: "Trend", color: TREND, shape: "line" },
          { label: "Pomiary", color: RAW, shape: "dot" },
        ]}
      />
      <div className="relative min-h-60 flex-1">
        <div className="absolute inset-0 overflow-hidden">
          <Chart
            definition={definition}
            ariaLabel="Wykres trendu masy ciała w kilogramach"
            initialWidth={560}
            style={{ height: "100%" }}
          />
        </div>
      </div>
    </>
  );
}
