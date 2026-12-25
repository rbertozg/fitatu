import { cache } from "react";
import Link from "next/link";
import { Dumbbell, Flame } from "lucide-react";
import { databaseErrorKind } from "@/db";
import { getOverview, getSettings } from "@/lib/daily-summary";
import { getActiveWorkoutName } from "@/lib/dashboard-queries";
import { todayString } from "@/lib/date";
import { plural } from "@/lib/format";

/** Bez bazy nawigacja ma działać dalej; pełny komunikat pokazuje `error.tsx`. */
const loadStatus = cache(async () => {
  try {
    const [overview, settings, activeWorkout] = await Promise.all([
      getOverview(todayString()),
      getSettings(),
      getActiveWorkoutName(),
    ]);
    return { ...overview, displayName: settings.displayName, activeWorkout };
  } catch (error) {
    if (databaseErrorKind(error)) return null;
    throw error;
  }
});

export async function SidebarStatus() {
  const status = await loadStatus();
  if (!status) return null;
  const { today, streaks, displayName, activeWorkout } = status;
  return (
    <div className="m-3 space-y-3 text-sm">
      {activeWorkout !== null && (
        <Link
          href="/trening"
          className="flex items-center gap-2 rounded-lg border border-heat-3 bg-card p-3 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Dumbbell className="size-4 shrink-0 text-heat-4" aria-hidden />
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">Trening w toku</span>
            <span className="block truncate font-medium">{activeWorkout}</span>
          </span>
        </Link>
      )}
      <div className="rounded-lg border border-sidebar-border bg-card p-3">
        <p className="mb-2 truncate text-xs text-muted-foreground">{displayName}</p>
        <div className="flex items-center gap-2">
          <Flame className="size-4 text-carbs" aria-hidden />
          <span className="font-medium tabular-nums">
            {streaks.current} {plural(streaks.current, "dzień", "dni", "dni")}
          </span>
          <span className="text-muted-foreground">serii</span>
        </div>
        <div className="mt-3 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>
            Nawyki {today.completedCount}/{today.activeCount}
          </span>
          <span className="text-foreground">{today.percent}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-heat-3" style={{ width: `${today.percent}%` }} />
        </div>
      </div>
    </div>
  );
}

/** Znacznik treningu w toku przy ikonie w dolnej nawigacji. */
export async function ActiveWorkoutDot() {
  const status = await loadStatus();
  if (!status || status.activeWorkout === null) return null;
  return (
    <span className="absolute -top-0.5 -right-1.5 size-2.5 rounded-full border-2 border-sidebar bg-heat-4">
      <span className="sr-only">trening w toku</span>
    </span>
  );
}
