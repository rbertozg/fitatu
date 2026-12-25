import type { MuscleSets } from "@/lib/workout-queries";

/** Serie robocze na partię mięśni z ostatnich 7 dni. */
export function WeeklyMuscles({ muscles }: { muscles: MuscleSets[] }) {
  const most = Math.max(1, ...muscles.map((item) => item.sets));
  return (
    <section aria-labelledby="weekly-muscles-title" className="rounded-xl border bg-card p-4">
      <h2 id="weekly-muscles-title" className="text-sm font-semibold">
        Serie na partię
      </h2>
      <p className="text-xs text-muted-foreground">Ostatnie 7 dni, bez rozgrzewki</p>
      {muscles.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">W tym tygodniu bez treningu.</p>
      ) : (
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm lg:grid-cols-1">
          {muscles.map(({ muscleGroup, sets }) => (
            <div key={muscleGroup}>
              <div className="flex justify-between gap-3">
                <dt className="min-w-0 truncate">{muscleGroup}</dt>
                <dd className="font-medium tabular-nums">{sets}</dd>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div
                  className="h-full rounded-full bg-heat-3"
                  style={{ width: `${(sets / most) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
