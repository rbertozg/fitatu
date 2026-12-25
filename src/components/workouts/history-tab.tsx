"use client";

import Link from "next/link";
import { CalendarCheck, Moon, X } from "lucide-react";
import { setRestDay } from "@/actions/workouts";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { formatDayLong, type DateString } from "@/lib/date";
import type { History, MuscleSets } from "@/lib/workout-queries";
import { HISTORY_PAGE_SIZE } from "./history-page-size";
import { HistoryRow } from "./history-row";
import { RestDayForm } from "./rest-day-form";
import { WeeklyMuscles } from "./weekly-muscles";

export function HistoryTab({
  history, muscles, today, limit,
}: {
  history: History;
  muscles: MuscleSets[];
  today: DateString;
  limit: number;
}) {
  const { pending, run } = useAction();

  const removeRestDay = (date: DateString) =>
    run(() => setRestDay({ date, isRestDay: false }), {
      success: "Cofnięto dzień regeneracji.",
      undo: () => setRestDay({ date, isRestDay: true }),
    });

  if (history.items.length === 0) {
    return (
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <EmptyState
          icon={CalendarCheck}
          title="Tu pojawią się Twoje treningi"
          description="Po zakończeniu pierwszego zobaczysz serie, objętość i rekordy."
          className="rounded-xl border bg-card"
        >
          <Link href="/trening" className={buttonVariants()}>
            Zacznij trening
          </Link>
        </EmptyState>
        <RestDayForm today={today} restDates={history.restDates} />
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-2">
        <WeeklyMuscles muscles={muscles} />
      </div>
      <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <ul className="@container divide-y rounded-xl border bg-card">
          {history.items.map((item) =>
            item.kind === "session" ? (
              <HistoryRow key={item.session.id} session={item.session} />
            ) : (
              <li
                key={`rest-${item.date}`}
                className="flex items-center gap-3 py-1 pr-2 pl-4 text-sm text-muted-foreground"
              >
                <Moon className="size-4 shrink-0 text-chart-2" aria-hidden />
                <span className="min-w-0 flex-1 py-1">
                  Regeneracja
                  <span className="block text-xs">{formatDayLong(item.date)}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={pending}
                  aria-label={`Cofnij dzień regeneracji: ${formatDayLong(item.date)}`}
                  onClick={() => removeRestDay(item.date)}
                >
                  <X aria-hidden />
                </Button>
              </li>
            ),
          )}
        </ul>
        {history.hasMore && (
          <Link
            href={`/trening?tab=historia&ile=${limit + HISTORY_PAGE_SIZE}`}
            replace
            scroll={false}
            className={buttonVariants({ variant: "outline", className: "w-full" })}
          >
            Pokaż więcej
          </Link>
        )}
      </div>
      <div className="lg:col-start-2">
        <RestDayForm today={today} restDates={history.restDates} />
      </div>
    </div>
  );
}
