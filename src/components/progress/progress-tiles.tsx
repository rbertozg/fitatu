import { ArrowDownRight, ArrowRight, ArrowUpRight, CircleCheckBig, Dumbbell, Scale, Utensils, type LucideIcon } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { YearProgress } from "@/lib/progress-queries";
import { RECENT_DAYS, summarizePeriod } from "./period-stats";
import { formatSigned } from "./signed";
import { buildWeightTrend, weeklyPace } from "./weight-trend";

type Direction = "up" | "down" | "flat";

const DIRECTIONS: Readonly<Record<Direction, { icon: LucideIcon; label: string }>> = {
  up: { icon: ArrowUpRight, label: "w górę" },
  down: { icon: ArrowDownRight, label: "w dół" },
  flat: { icon: ArrowRight, label: "bez zmian" },
};

function directionOf(change: number, threshold: number): Direction {
  if (Math.abs(change) < threshold) return "flat";
  return change > 0 ? "up" : "down";
}

function Tile({ icon: Icon, label, value, unit, note, direction }: {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  note: string;
  direction?: Direction;
}) {
  const arrow = direction && DIRECTIONS[direction];
  return (
    <div className="min-w-0 rounded-xl border bg-card px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-base font-normal text-muted-foreground">{unit}</span>}
      </dd>
      <dd className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
        {arrow && (
          <>
            <arrow.icon className="size-3.5 shrink-0" aria-hidden />
            <span className="sr-only">{arrow.label}, </span>
          </>
        )}
        {note}
      </dd>
    </div>
  );
}

const NO_PREVIOUS = "bez wcześniejszych danych";
const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

/** „Czy idę w dobrą stronę?”: ostatnie 30 pełnych dni na tle poprzednich 30. */
export function ProgressTiles({ progress }: { progress: YearProgress }) {
  const { days, settings, weights } = progress;
  const now = summarizePeriod(days.slice(-RECENT_DAYS - 1, -1));
  const before = summarizePeriod(days.slice(-2 * RECENT_DAYS - 1, -RECENT_DAYS - 1));
  const trend = buildWeightTrend(weights);
  const pace = weeklyPace(trend);
  const kcalChange = ratio(now.kcalInRange, now.loggedDays) - ratio(before.kcalInRange, before.loggedDays);
  const habitsNow = ratio(now.habitsDone, now.habitsDue);
  const habitsBefore = ratio(before.habitsDone, before.habitsDue);
  const perWeek = (trainingDays: number) => formatNumber((trainingDays / RECENT_DAYS) * 7, 1);

  return (
    <section aria-labelledby="tiles-title">
      <h2 id="tiles-title" className="mb-2 text-sm text-muted-foreground">
        Ostatnie {RECENT_DAYS} dni na tle poprzednich {RECENT_DAYS}
      </h2>
      <dl className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Tile
          icon={Scale}
          label="Trend masy"
          value={trend.length > 0 ? formatNumber(trend[trend.length - 1].trend, 1) : "–"}
          unit={trend.length > 0 ? "kg" : undefined}
          direction={pace === null ? undefined : directionOf(pace, 0.05)}
          note={
            pace !== null
              ? `${formatSigned(pace, 2)} kg na tydzień`
              : trend.length > 0
                ? "tempo po tygodniu pomiarów"
                : "dodaj pierwszy pomiar"
          }
        />
        <Tile
          icon={Utensils}
          label="Kalorie w celu"
          value={now.loggedDays > 0 ? String(now.kcalInRange) : "–"}
          unit={now.loggedDays > 0 ? `z ${now.loggedDays} dni` : undefined}
          direction={now.loggedDays > 0 && before.loggedDays > 0 ? directionOf(kcalChange, 0.01) : undefined}
          note={
            now.loggedDays === 0
              ? "brak wpisów w dzienniku"
              : before.loggedDays > 0
                ? `wcześniej ${before.kcalInRange} z ${before.loggedDays}`
                : NO_PREVIOUS
          }
        />
        <Tile
          icon={Dumbbell}
          label="Dni treningowe"
          value={perWeek(now.trainingDays)}
          unit="na tydzień"
          direction={directionOf(now.trainingDays - before.trainingDays, 1)}
          note={`wcześniej ${perWeek(before.trainingDays)}, cel ${settings.weeklyWorkoutTarget}`}
        />
        <Tile
          icon={CircleCheckBig}
          label="Nawyki"
          value={now.habitsDue > 0 ? `${Math.round(habitsNow * 100)}%` : "–"}
          direction={now.habitsDue > 0 && before.habitsDue > 0 ? directionOf(habitsNow - habitsBefore, 0.01) : undefined}
          note={
            progress.habits.length === 0
              ? "dodaj pierwszy nawyk"
              : now.habitsDue === 0
                ? "wynik pojawi się jutro"
                : before.habitsDue > 0
                  ? `wcześniej ${Math.round(habitsBefore * 100)}%`
                  : NO_PREVIOUS
          }
        />
      </dl>
    </section>
  );
}
