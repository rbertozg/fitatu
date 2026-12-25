"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Trophy } from "lucide-react";
import { applyPlanChange } from "@/actions/workouts";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { formatNumber, plural } from "@/lib/format";
import type { FinishResult, PlanChange, WorkoutRecord } from "@/lib/workout-queries";
import { StatTile } from "./stat-tile";
import { formatKg, formatMinutes, formatSet } from "./workout-format";

/** Podsumowanie po zapisaniu treningu. */
export function ResultDialog({ result, open, onOpenChange }: {
  result: FinishResult;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const done = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent showCloseButton={false} className="sm:max-w-md" initialFocus={done}>
        <DialogHeader>
          <DialogTitle>Trening zapisany</DialogTitle>
          <DialogDescription>{result.name}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-3 gap-2">
          <StatTile label="Czas" value={formatMinutes(result.durationMinutes)} />
          <StatTile label="Serie" value={formatNumber(result.setCount)} />
          <StatTile label="Objętość" value={formatKg(result.volumeKg, 0)} />
        </dl>
        <Records records={result.records} />
        {result.planChange && <PlanUpdate change={result.planChange} />}
        <DialogFooter>
          <Link href="/trening?tab=historia" className={buttonVariants({ variant: "outline" })}>
            Zobacz historię
          </Link>
          <DialogClose ref={done} render={<Button />}>Gotowe</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Records({ records }: { records: WorkoutRecord[] }) {
  if (records.length === 0) {
    return <p className="text-muted-foreground">Tym razem bez nowych rekordów.</p>;
  }
  return (
    <section>
      <h3 className="flex items-center gap-2 font-medium">
        <Trophy className="size-4 text-carbs" aria-hidden />
        {records.length} {plural(records.length, "nowy rekord", "nowe rekordy", "nowych rekordów")}
      </h3>
      <ul className="mt-2 max-h-[35dvh] divide-y overflow-y-auto rounded-lg border">
        {records.map((record) => (
          <li key={record.exerciseName} className="px-3 py-2 tabular-nums">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{record.exerciseName}</span>
              <span className="shrink-0 font-medium">{formatSet(record)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {record.est1RmKg > record.previous.best1RmKg
                ? `Szac. 1RM ${formatKg(record.est1RmKg, 1)}, wcześniej ${formatKg(record.previous.best1RmKg, 1)}`
                : `Najwyższy ciężar, wcześniej ${formatKg(record.previous.maxWeightKg)}`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanUpdate({ change }: { change: PlanChange }) {
  const { pending, run } = useAction();
  const [updated, setUpdated] = useState(false);
  if (updated) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border px-3 py-2">
        <CircleCheck className="size-4 shrink-0 text-heat-4" aria-hidden />
        Plan „{change.planName}” jest zaktualizowany.
      </p>
    );
  }
  return (
    <section className="rounded-lg border p-3">
      <h3 className="font-medium">Ćwiczenia inne niż w planie „{change.planName}”</h3>
      <ul className="mt-1.5 space-y-0.5 text-muted-foreground">
        {change.added.length > 0 && <li>Dodane: {change.added.join(", ")}</li>}
        {change.removed.length > 0 && <li>Usunięte: {change.removed.join(", ")}</li>}
      </ul>
      <Button
        variant="outline"
        className="mt-3 w-full"
        disabled={pending}
        onClick={() =>
          run(() => applyPlanChange({ planId: change.planId, exercises: change.exercises }), {
            onSuccess: () => setUpdated(true),
          })
        }
      >
        Zaktualizuj plan
      </Button>
    </section>
  );
}
