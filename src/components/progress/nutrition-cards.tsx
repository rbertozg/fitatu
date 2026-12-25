import Link from "next/link";
import { Utensils } from "lucide-react";
import { KcalChart } from "@/components/charts/kcal-chart";
import { isKcalDayInRange, type KcalDay } from "@/components/charts/kcal-day";
import { MacroChart } from "@/components/charts/macro-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { formatDayShort, type DateString } from "@/lib/date";
import { formatNumber, plural } from "@/lib/format";
import type { ProgressDay } from "@/lib/progress-queries";
import { ChartCard, type Stat } from "./chart-card";
import { isLogged, RECENT_DAYS, summarizePeriod } from "./period-stats";
import { formatSigned } from "./signed";

/** Krócej niż w dymku wykresu, żeby wiersz tabeli mieścił się w jednej linii na telefonie. */
function summarizeKcalDay(day: KcalDay, today: DateString): string {
  if (day.date === today) return "w toku";
  return `${formatSigned(day.kcal - day.target, 0)}, ${isKcalDayInRange(day) ? "w celu" : "poza"}`;
}

/** Cel z okresu; po zmianie celu w trakcie pokazujemy średnią, żeby porównanie było uczciwe. */
function describeGoal(average: number, latest: number, unit: string): string {
  const label = average === latest ? "cel" : "śr. cel";
  return `${label} ${formatNumber(average)} ${unit}`;
}

/** Kalorie i makroskładniki: 30 pełnych dni oraz trwający dzisiejszy (ostatni w `days`). */
export function NutritionCards({ days, today }: { days: readonly ProgressDay[]; today: DateString }) {
  const { loggedDays, average, averageGoals, kcalInRange, proteinInRange } = summarizePeriod(
    days.filter((day) => day.date !== today),
  );
  const { goals } = days[days.length - 1];

  if (!days.some(isLogged)) {
    return (
      <ChartCard title="Kalorie i makroskładniki" className="flex-1">
        <EmptyState
          icon={Utensils}
          title={`Brak wpisów z ostatnich ${RECENT_DAYS} dni`}
          description="Zapisz posiłki w dzienniku, a zobaczysz tu średnie i zgodność z celem."
          className="flex-1 justify-center"
        >
          <Link href="/dieta" className={buttonVariants({ variant: "outline" })}>
            Dodaj posiłek
          </Link>
        </EmptyState>
      </ChartCard>
    );
  }

  const missing = RECENT_DAYS - loggedDays;
  const basis =
    loggedDays > 0
      ? `Średnie z ${loggedDays} ${plural(loggedDays, "dnia", "dni", "dni")} z wpisami`
      : "Średnie pojawią się jutro, gdy skończy się pierwszy dzień z wpisami.";
  const kcalStats: Stat[] = [
    {
      label: "Średnio dziennie",
      value: `${formatNumber(average.kcal)} kcal`,
      note: describeGoal(averageGoals.dailyKcalTarget, goals.dailyKcalTarget, "kcal"),
    },
    {
      label: "Dni w celu",
      value: `${kcalInRange} z ${loggedDays}`,
      note: `tolerancja ±${formatNumber(goals.kcalTolerance)}`,
    },
    {
      label: "Różnica od celu",
      value: `${formatNumber(Math.abs(average.kcal - averageGoals.dailyKcalTarget))} kcal`,
      note: average.kcal >= averageGoals.dailyKcalTarget ? "średnio powyżej" : "średnio poniżej",
    },
  ];
  const macroStats: Stat[] = [
    {
      label: "Białko",
      value: `${formatNumber(average.proteinG)} g`,
      note: describeGoal(averageGoals.proteinTargetG, goals.proteinTargetG, "g"),
    },
    {
      label: "Węglowodany",
      value: `${formatNumber(average.carbsG)} g`,
      note: describeGoal(averageGoals.carbsTargetG, goals.carbsTargetG, "g"),
    },
    {
      label: "Tłuszcz",
      value: `${formatNumber(average.fatG)} g`,
      note: describeGoal(averageGoals.fatTargetG, goals.fatTargetG, "g"),
    },
  ];
  const kcalDays = days.map(({ date, kcal, goals: target }) => ({
    date,
    kcal,
    target: target.dailyKcalTarget,
    tolerance: target.kcalTolerance,
  }));
  const logged = days.filter(isLogged).toReversed();

  return (
    <>
      <ChartCard
        title="Kalorie"
        description={
          loggedDays === 0
            ? basis
            : missing > 0
              ? `${basis}. Pominięto ${missing} ${plural(missing, "dzień", "dni", "dni")} bez wpisów i dzisiejszy.`
              : `${basis}, bez dzisiejszego`
        }
        stats={loggedDays > 0 ? kcalStats : undefined}
        table={{
          columns: ["Data", "Kalorie", "Cel", "Wynik"],
          rows: kcalDays
            .filter((day) => day.kcal > 0)
            .map((day) => [
              formatDayShort(day.date),
              formatNumber(day.kcal),
              formatNumber(day.target),
              summarizeKcalDay(day, today),
            ])
            .reverse(),
        }}
      >
        <KcalChart days={kcalDays} today={today} />
      </ChartCard>
      <ChartCard
        title="Makroskładniki"
        description={
          loggedDays > 0
            ? `${basis}. Co najmniej 90% celu białka: ${proteinInRange} z ${loggedDays}.`
            : basis
        }
        stats={loggedDays > 0 ? macroStats : undefined}
        table={{
          columns: ["Data", "Białko", "Węglowodany", "Tłuszcz"],
          rows: logged.map((day) => [
            formatDayShort(day.date),
            `${formatNumber(day.proteinG)} g`,
            `${formatNumber(day.carbsG)} g`,
            `${formatNumber(day.fatG)} g`,
          ]),
        }}
      >
        <MacroChart
          days={days.map(({ date, proteinG, carbsG, fatG, goals: target }) => ({
            date,
            proteinG,
            carbsG,
            fatG,
            targets: {
              proteinG: target.proteinTargetG,
              carbsG: target.carbsTargetG,
              fatG: target.fatTargetG,
            },
          }))}
        />
      </ChartCard>
    </>
  );
}
