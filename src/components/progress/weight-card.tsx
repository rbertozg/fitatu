"use client";

import { useMemo, useState } from "react";
import { Scale, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteBodyWeight, saveBodyWeight } from "@/actions/settings";
import { WeightChart } from "@/components/charts/weight-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { addDays, formatDayShort, isDateString, type DateString } from "@/lib/date";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { WeightEntry } from "@/lib/progress-queries";
import { ChartCard, type ChartTable, type Stat } from "./chart-card";
import { formatSigned } from "./signed";
import { buildWeightTrend, weeklyPace, type TrendPoint } from "./weight-trend";

const RANGES = [
  { days: 30, label: "30 dni" },
  { days: 90, label: "90 dni" },
  { days: 365, label: "Rok" },
] as const;
type RangeDays = (typeof RANGES)[number]["days"];

const RECENT_COUNT = 3;

const formatDay = (date: DateString) => `${formatDayShort(date)} ${date.slice(0, 4)}`;

function describeStats(trend: readonly TrendPoint[], visible: readonly TrendPoint[], range: RangeDays): Stat[] {
  const last = trend[trend.length - 1];
  const pace = weeklyPace(trend);
  const change = visible.length > 1 ? last.trend - visible[0].trend : null;
  return [
    { label: "Trend teraz", value: `${formatNumber(last.trend, 1)} kg`, note: `do ${formatDayShort(last.date)}` },
    {
      label: "Tempo",
      value: pace === null ? "–" : `${formatSigned(pace, 2)} kg`,
      note: pace === null ? "po tygodniu pomiarów" : "na tydzień",
    },
    {
      label: "Zmiana trendu",
      value: change === null ? "–" : `${formatSigned(change, 1)} kg`,
      note:
        change === null
          ? "za mało pomiarów"
          : trend[0].date === visible[0].date
            ? `od ${formatDayShort(visible[0].date)}`
            : `w ${range} dni`,
    },
  ];
}

function buildTable(visible: readonly TrendPoint[]): ChartTable {
  return {
    columns: ["Data", "Pomiar", "Trend"],
    rows: visible
      .filter((point) => point.weightKg !== null)
      .map(({ date, weightKg, trend }) => [
        formatDay(date),
        `${formatNumber(weightKg ?? 0, 1)} kg`,
        `${formatNumber(trend, 1)} kg`,
      ])
      .reverse(),
  };
}

function WeightForm({ entries, today }: { entries: readonly WeightEntry[]; today: DateString }) {
  const { pending, run } = useAction();
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState("");
  const existing = entries.find((entry) => entry.date === date);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const weightKg = parseDecimal(weight);
    if (weightKg === null) {
      toast.error("Podaj masę ciała, np. 82,5.");
      return;
    }
    if (!isDateString(date)) {
      toast.error("Wybierz datę pomiaru.");
      return;
    }
    run(() => saveBodyWeight({ date, weightKg }), {
      success: existing ? "Zastąpiono pomiar" : "Dodano pomiar",
      undo: () =>
        existing ? saveBodyWeight({ date, weightKg: existing.weightKg }) : deleteBodyWeight(date),
      onSuccess: () => setWeight(""),
    });
  }

  return (
    <form onSubmit={submit} className="mt-4 border-t pt-4">
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-3 sm:grid-cols-[7rem_10rem_auto] sm:justify-start">
        <div className="space-y-1.5">
          <Label htmlFor="weight-value">Masa (kg)</Label>
          <Input
            id="weight-value"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            placeholder="82,5"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="weight-date">Dzień</Label>
          <Input
            id="weight-date"
            type="date"
            max={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={pending} className="max-sm:col-span-2">
          {existing ? "Zastąp pomiar" : "Dodaj pomiar"}
        </Button>
      </div>
      {existing && (
        <p className="mt-2 text-xs text-muted-foreground tabular-nums">
          Z tego dnia masz już {formatNumber(existing.weightKg, 1)} kg. Nowy pomiar go zastąpi.
        </p>
      )}
    </form>
  );
}

function RecentEntries({ entries }: { entries: readonly WeightEntry[] }) {
  const { pending, run } = useAction();
  const recent = entries.slice(-RECENT_COUNT - 1).reverse();
  return (
    <div className="mt-4">
      <h3 className="text-xs font-medium text-muted-foreground">Ostatnie pomiary</h3>
      <ul className="mt-1 divide-y text-sm tabular-nums">
        {recent.slice(0, RECENT_COUNT).map(({ date, weightKg }, index) => {
          const previous = recent.at(index + 1);
          return (
            <li key={date} className="flex items-center gap-3 py-1">
              <span className="w-24 text-muted-foreground">{formatDay(date)}</span>
              <span className="font-medium">{formatNumber(weightKg, 1)} kg</span>
              <span className="text-xs text-muted-foreground">
                {previous && formatSigned(weightKg - previous.weightKg, 1)}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ml-auto"
                disabled={pending}
                aria-label={`Usuń pomiar z ${formatDayShort(date)}`}
                onClick={() =>
                  run(() => deleteBodyWeight(date), {
                    success: "Usunięto pomiar",
                    undo: () => saveBodyWeight({ date, weightKg }),
                  })
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function WeightCard({ entries, today }: { entries: readonly WeightEntry[]; today: DateString }) {
  const [range, setRange] = useState<RangeDays>(90);
  const trend = useMemo(() => buildWeightTrend(entries), [entries]);
  const visible = useMemo(() => {
    const from = addDays(today, -range);
    return trend.filter((point) => point.date >= from);
  }, [trend, today, range]);

  if (trend.length === 0) {
    return (
      <ChartCard title="Masa ciała">
        <EmptyState
          icon={Scale}
          title="Nie ma jeszcze pomiarów"
          description="Wpisz dzisiejszą masę poniżej. Po tygodniu pomiarów zobaczysz trend i tempo zmian."
          className="flex-1 justify-center"
        />
        <WeightForm entries={entries} today={today} />
      </ChartCard>
    );
  }

  return (
    <ChartCard
      title="Masa ciała"
      stats={describeStats(trend, visible, range)}
      table={buildTable(visible)}
      action={
        <div role="group" aria-label="Zakres wykresu masy ciała" className="flex rounded-lg border p-0.5 max-lg:*:flex-1">
          {RANGES.map(({ days, label }) => (
            <Button
              key={days}
              size="sm"
              variant={range === days ? "secondary" : "ghost"}
              aria-pressed={range === days}
              onClick={() => setRange(days)}
            >
              {label}
            </Button>
          ))}
        </div>
      }
      footer={
        <>
          <p className="mt-3 text-xs text-muted-foreground">
            Trend wygładza dzienne wahania, np. przez wodę i sól. Patrz na linię, a nie na pojedyncze pomiary.
          </p>
          <WeightForm entries={entries} today={today} />
          <RecentEntries entries={entries} />
        </>
      }
    >
      {visible.length > 0 ? (
        <WeightChart points={visible} lastDate={today} />
      ) : (
        <EmptyState
          icon={Scale}
          title="Brak pomiarów w tym zakresie"
          description={`Ostatni pomiar jest z ${formatDay(trend[trend.length - 1].date)}. Wybierz dłuższy zakres albo dodaj nowy pomiar.`}
          className="min-h-60 flex-1 justify-center"
        />
      )}
    </ChartCard>
  );
}
