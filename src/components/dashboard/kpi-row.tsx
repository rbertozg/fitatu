import type { ReactNode } from "react";
import { Drumstick, Flame, ListChecks, Utensils, type LucideIcon } from "lucide-react";
import type { DaySummary, Streaks } from "@/lib/daily-summary";
import { formatNumber, plural } from "@/lib/format";

function Kpi({ icon: Icon, label, value, unit, note }: {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  note: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="size-4" aria-hidden />
        {label}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-base font-normal text-muted-foreground">{unit}</span>}
      </p>
      <p className="text-xs text-muted-foreground tabular-nums">{note}</p>
    </div>
  );
}

export function KpiRow({ today, streaks }: { today: DaySummary; streaks: Streaks }) {
  const { goals } = today;
  const remaining = goals.dailyKcalTarget - today.kcal;
  const days = (count: number) => plural(count, "dzień", "dni", "dni");
  return (
    <section
      aria-label="Najważniejsze liczby"
      className="grid grid-cols-2 gap-3 md:gap-4 lg:order-first lg:col-span-2 lg:grid-cols-4 xl:col-span-3"
    >
      <Kpi
        icon={Utensils}
        label={remaining >= 0 ? "Kalorie pozostałe" : "Kalorie ponad cel"}
        value={formatNumber(Math.abs(remaining))}
        unit="kcal"
        note={`${formatNumber(today.kcal)} z ${formatNumber(goals.dailyKcalTarget)} kcal`}
      />
      <Kpi
        icon={Drumstick}
        label="Białko"
        value={formatNumber(today.proteinG)}
        unit="g"
        note={`cel ${formatNumber(goals.proteinTargetG)} g`}
      />
      <Kpi
        icon={Flame}
        label="Seria"
        value={formatNumber(streaks.current)}
        unit={days(streaks.current)}
        note={`najdłuższa: ${formatNumber(streaks.longest)} ${days(streaks.longest)}`}
      />
      <Kpi
        icon={ListChecks}
        label="Ukończenie dnia"
        value={`${today.percent}%`}
        note={`nawyki: ${today.completedCount} z ${today.activeCount}`}
      />
    </section>
  );
}
