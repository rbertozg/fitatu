"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, Flame, MoreVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDayShort } from "@/lib/date";
import type { ActiveExercise, ActiveSet } from "@/lib/workout-queries";
import type { SetDraft } from "./set-draft";
import { SetRow, type SetRowActions } from "./set-row";
import { formatClock, formatRange } from "./workout-format";

export interface ExerciseActions {
  onMove: (offset: 1 | -1) => void;
  onSwap: () => void;
  onRemove: () => void;
  onAddSet: (isWarmup: boolean) => void;
}

export function ExerciseCard({
  exercise, isFirst, isLast, pending, shown, setActions, actions,
}: {
  exercise: ActiveExercise;
  isFirst: boolean;
  isLast: boolean;
  /** Trwa zmiana, której wyniku nie znamy z góry (dodanie lub zamiana ćwiczenia). */
  pending: boolean;
  shown: (set: ActiveSet) => SetDraft;
  setActions: (set: ActiveSet) => SetRowActions;
  actions: ExerciseActions;
}) {
  const [removing, setRemoving] = useState(false);
  const { exerciseId, name, target, last, restSeconds, sets } = exercise;
  const canRemoveSets = sets.length > 1;
  const removingNow = removing && canRemoveSets;
  const titleId = `exercise-${exerciseId}`;

  const rows = sets.map((set) => ({ set, draft: shown(set) }));
  // Łamie się tylko między informacjami, nie w ich środku.
  const details = [
    exercise.muscleGroup,
    target && `cel ${target.sets} × ${formatRange(target.repsMin, target.repsMax)}`,
    restSeconds !== null && `przerwa ${formatClock(restSeconds)}`,
    last ? `ostatnio ${formatDayShort(last.date)}` : "pierwszy raz",
  ]
    .filter((item) => typeof item === "string")
    .map((item) => item.replaceAll(" ", "\u00a0"))
    .join(" · ");

  return (
    <section
      id={`card-${exerciseId}`}
      aria-labelledby={titleId}
      className="@container rounded-xl border bg-card"
    >
      <div className="flex items-start gap-2 py-2 pr-1 pl-4 @md:pr-3">
        <div className="min-w-0 flex-1 py-1">
          <h3 id={titleId} className="font-medium break-words">
            {name}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{details}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={`Opcje ćwiczenia: ${name}`} />}
          >
            <MoreVertical aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem disabled={isFirst} onClick={() => actions.onMove(-1)}>
              <ArrowUp aria-hidden />
              Przesuń wyżej
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isLast} onClick={() => actions.onMove(1)}>
              <ArrowDown aria-hidden />
              Przesuń niżej
            </DropdownMenuItem>
            <DropdownMenuItem disabled={pending} onClick={actions.onSwap}>
              <ArrowLeftRight aria-hidden />
              Zamień na inne
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.onAddSet(true)}>
              <Flame aria-hidden />
              Dodaj rozgrzewkę
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Szersza karta ma „×” przy każdej serii. */}
            <DropdownMenuItem
              className="md:hidden"
              disabled={!canRemoveSets}
              onClick={() => setRemoving(true)}
            >
              <Trash2 aria-hidden />
              Usuń serie
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={actions.onRemove}>
              <Trash2 aria-hidden />
              Usuń ćwiczenie
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="px-2 pb-2 @md:px-3">
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-muted-foreground *:pb-1 *:font-normal">
              <th scope="col" className="w-11 @md:w-14">Seria</th>
              <th scope="col">Poprzednio</th>
              <th scope="col" className="w-[4.75rem] @max-xs:w-16 @md:w-[23%]">kg</th>
              <th scope="col" className="w-15 @max-xs:w-12 @md:w-[19%]">Powt.</th>
              <th scope="col" className={removingNow ? "w-14 @max-md:hidden @md:w-20" : "w-13 @max-xs:w-12 @md:w-20"}>
                <span className="@max-md:sr-only">Zrobione</span>
              </th>
              <th scope="col" className={removingNow ? "w-13" : "w-11 @max-md:hidden"}>
                <span className="sr-only">Usuń</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ set, draft }, index) => {
              // „Poprzednio” zawiera tylko serie robocze, więc rozgrzewka nie przesuwa numeracji.
              const number = rows.slice(0, index + 1).filter((row) => !row.draft.isWarmup).length;
              return (
                <SetRow
                  key={set.id}
                  setId={set.id}
                  exerciseName={name}
                  number={number}
                  draft={draft}
                  previous={last?.sets[number - 1] ?? null}
                  repsHint={target ? formatRange(target.repsMin, target.repsMax) : "0"}
                  removing={removingNow}
                  canRemove={canRemoveSets}
                  actions={setActions(set)}
                />
              );
            })}
          </tbody>
        </table>
        {removingNow ? (
          <Button variant="outline" className="mt-2 w-full" onClick={() => setRemoving(false)}>
            Zakończ usuwanie
          </Button>
        ) : (
          <Button variant="ghost" className="mt-1 w-full" onClick={() => actions.onAddSet(false)}>
            <Plus aria-hidden />
            Dodaj serię
          </Button>
        )}
      </div>
    </section>
  );
}
