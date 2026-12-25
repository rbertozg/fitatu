import type { DateString } from "@/lib/date";
import type { StrengthProgress, YearProgress } from "@/lib/progress-queries";
import { HeatmapSection } from "./heatmap-section";
import { NutritionCards } from "./nutrition-cards";
import { RECENT_DAYS } from "./period-stats";
import { ProgressTiles } from "./progress-tiles";
import { StrengthCard } from "./strength-card";
import { WeightCard } from "./weight-card";

/** Zakładka „Przegląd”: najpierw odpowiedź w liczbach, potem kalendarz i wykresy. */
export function ProgressOverview({
  progress,
  strength,
  today,
  initialDate,
}: {
  progress: YearProgress;
  strength: StrengthProgress;
  today: DateString;
  /** Dzień do otwarcia od razu po wejściu. */
  initialDate: DateString | null;
}) {
  return (
    <div className="space-y-4">
      <ProgressTiles progress={progress} />
      <HeatmapSection progress={progress} today={today} initialDate={initialDate} />
      <div className="grid gap-4 lg:grid-cols-2">
        <WeightCard entries={progress.weights} today={today} />
        <div className="flex min-w-0 flex-col gap-4">
          <NutritionCards days={progress.days.slice(-RECENT_DAYS - 1)} today={today} />
        </div>
      </div>
      <StrengthCard strength={strength} />
    </div>
  );
}
