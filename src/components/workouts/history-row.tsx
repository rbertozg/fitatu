"use client";

import { useId, useState } from "react";
import { ChevronDown, Trash2, Trophy } from "lucide-react";
import { deleteSession } from "@/actions/workouts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { formatDayLong } from "@/lib/date";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { HistoryExercise, HistorySession } from "@/lib/workout-queries";
import { formatKg, formatMinutes, formatSets } from "./workout-format";

/** Wiersz historii; szczegóły rozwijają się w miejscu. */
export function HistoryRow({ session }: { session: HistorySession }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const { prCount, setCount, durationMinutes } = session;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left text-sm outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @2xl:grid-cols-[minmax(0,1fr)_auto_1rem]"
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0">
          <span className="block font-medium break-words">{session.name}</span>
          <span className="block text-xs text-muted-foreground">{formatDayLong(session.date)}</span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-muted-foreground transition-transform @2xl:order-last",
            open && "rotate-180",
          )}
          aria-hidden
        />
        <span className="flex flex-wrap gap-x-3 text-muted-foreground tabular-nums @max-2xl:col-span-2 @max-2xl:text-xs @2xl:gap-x-0 @2xl:text-right">
          <span className="@2xl:w-24">
            {durationMinutes === null ? "bez czasu" : formatMinutes(durationMinutes)}
          </span>
          <span className="text-foreground @2xl:w-24">{formatKg(session.volumeKg, 0)}</span>
          <span className="@2xl:w-20">
            {setCount} {plural(setCount, "seria", "serie", "serii")}
          </span>
          <span className="@2xl:w-28">
            {prCount > 0 && (
              <span className="inline-flex items-center gap-1 text-carbs">
                <Trophy className="size-3.5" aria-hidden />
                {prCount} {plural(prCount, "rekord", "rekordy", "rekordów")}
              </span>
            )}
          </span>
        </span>
      </button>
      {open && <SessionDetails id={detailsId} session={session} />}
    </li>
  );
}

function SessionDetails({ id, session }: { id: string; session: HistorySession }) {
  const { pending, run } = useAction();
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <div id={id} className="border-t bg-background/40 px-4 py-3 text-sm">
      {session.exercises.length > 0 ? (
        <ul className="grid gap-x-8 gap-y-3 xl:grid-cols-2">
          {session.exercises.map((exercise) => (
            <ExerciseSummary key={exercise.exerciseId} exercise={exercise} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Ten trening nie ma zapisanych serii.</p>
      )}
      {session.notes && (
        <p className="mt-3 border-t pt-3 break-words whitespace-pre-wrap text-muted-foreground">
          {session.notes}
        </p>
      )}
      <Button
        variant="ghost"
        className="mt-2 -ml-2.5 text-destructive hover:text-destructive"
        disabled={pending}
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 aria-hidden />
        Usuń trening
      </Button>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Usunąć trening „${session.name}”?`}
        description={`${formatDayLong(session.date)}. Zniknie na stałe z historii, wykresów i najlepszych wyników.`}
        confirmLabel="Usuń trening"
        onConfirm={() =>
          run(() => deleteSession({ sessionId: session.id }), { success: "Trening usunięty." })
        }
      />
    </div>
  );
}

function ExerciseSummary({ exercise }: { exercise: HistoryExercise }) {
  const warmups = exercise.sets.filter((set) => set.isWarmup);
  const working = exercise.sets.filter((set) => !set.isWarmup);
  const records = exercise.sets.filter((set) => set.isPr);
  return (
    <li>
      <h3 className="font-medium break-words">{exercise.name}</h3>
      <p className="text-muted-foreground tabular-nums">{formatSets(working)}</p>
      {warmups.length > 0 && (
        <p className="text-xs text-muted-foreground tabular-nums">Rozgrzewka: {formatSets(warmups)}</p>
      )}
      {records.length > 0 && (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-carbs tabular-nums">
          <Trophy className="size-3" aria-hidden />
          Rekord: {formatSets(records)}
        </p>
      )}
    </li>
  );
}
