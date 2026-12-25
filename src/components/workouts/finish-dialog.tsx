"use client";

import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { plural } from "@/lib/format";
import { StatTile } from "./stat-tile";
import type { WorkoutTotals } from "./set-draft";
import { Elapsed } from "./workout-bar";
import { formatKg } from "./workout-format";

export interface PendingSets {
  exerciseName: string;
  count: number;
  /** Ile z nich ma wpisane powtórzenia, czyli da się je zaliczyć. */
  completable: number;
}

/** Ostatnie pytanie przed zakończeniem: co zrobić z niezaliczonymi seriami. */
export function FinishDialog({
  open, onOpenChange, startedAtMs, totals, doneCount, unticked, pending, onFinish, onAbandon,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  startedAtMs: number;
  totals: WorkoutTotals;
  /** Zaliczone serie razem z rozgrzewką. */
  doneCount: number;
  unticked: PendingSets[];
  pending: boolean;
  onFinish: (completeUnticked: boolean) => void;
  onAbandon: () => void;
}) {
  const left = unticked.reduce((sum, item) => sum + item.count, 0);
  const completable = unticked.reduce((sum, item) => sum + item.completable, 0);
  const series = (count: number) => `${count} ${plural(count, "serię", "serie", "serii")}`;

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Zakończyć trening?</DialogTitle>
          <DialogDescription>
            {doneCount === 0
              ? "Żadna seria nie jest jeszcze zaliczona, więc nie ma czego zapisać."
              : left === 0
                ? "Wszystkie serie są zaliczone."
                : `Zostało ${left} ${plural(left, "niezaliczona seria", "niezaliczone serie", "niezaliczonych serii")}. Zdecyduj, co z nimi zrobić.`}
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-3 gap-2">
          <StatTile label="Czas" value={<Elapsed startedAtMs={startedAtMs} />} />
          <StatTile label="Serie" value={`${totals.done}/${totals.total}`} />
          <StatTile label="Objętość" value={formatKg(totals.volumeKg, 0)} />
        </dl>
        {left > 0 && doneCount > 0 && (
          <ul className="max-h-[30dvh] divide-y overflow-y-auto rounded-lg border">
            {unticked.map((item) => (
              <li key={item.exerciseName} className="flex justify-between gap-3 px-3 py-2">
                <span className="min-w-0 break-words">{item.exerciseName}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {item.count} {plural(item.count, "seria", "serie", "serii")}
                </span>
              </li>
            ))}
          </ul>
        )}
        {completable > 0 && completable < left && (
          <p className="text-xs text-muted-foreground">
            Serii bez wpisanych powtórzeń nie da się zaliczyć, więc zostaną pominięte.
          </p>
        )}
        <div className="grid gap-2">
          {doneCount > 0 && (
            <Button size="lg" disabled={pending} onClick={() => onFinish(false)}>
              <CheckCheck aria-hidden />
              {left > 0 ? `Zakończ i pomiń ${series(left)}` : "Zakończ trening"}
            </Button>
          )}
          {completable > 0 && (
            <Button size="lg" variant="outline" disabled={pending} onClick={() => onFinish(true)}>
              Zalicz {series(completable)} i zakończ
            </Button>
          )}
          <Button size="lg" variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>
            Wróć do treningu
          </Button>
          {doneCount === 0 && (
            <Button
              size="lg"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={pending}
              onClick={onAbandon}
            >
              Porzuć trening
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
