"use client";

import { useOptimistic, useRef, useState } from "react";
import { Dumbbell, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  abandonWorkout,
  addSessionExercise,
  addSet,
  finishWorkout,
  removeSessionExercise,
  removeSet,
  reorderSessionExercises,
  restoreSets,
  saveSessionNotes,
  swapSessionExercise,
} from "@/actions/workouts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { formatDayLong, type DateString } from "@/lib/date";
import type {
  ActiveExercise,
  ActiveSession,
  ActiveSet,
  ExerciseOption,
  FinishResult,
} from "@/lib/workout-queries";
import { ExerciseCard, type ExerciseActions } from "./exercise-card";
import { ExercisePicker } from "./exercise-picker";
import { FinishDialog } from "./finish-dialog";
import { RestTimerPanel } from "./rest-timer";
import { restTimer } from "./rest-timer-store";
import { applySessionChange, newSetId } from "./session-changes";
import {
  canComplete,
  focusSetInput,
  parseDraft,
  parseReps,
  sumDrafts,
  toDraft,
  type SetField,
} from "./set-draft";
import type { SetRowActions } from "./set-row";
import { useSetDrafts } from "./use-set-drafts";
import { WakeLockToggle } from "./wake-lock";
import { WorkoutBar, WorkoutSummary } from "./workout-bar";

export function ActiveWorkout({
  session, today, options, onFinished,
}: {
  session: ActiveSession;
  today: DateString;
  options: ExerciseOption[];
  onFinished: (result: FinishResult) => void;
}) {
  const { pending, run } = useAction();
  const { pending: finishing, run: runFinish } = useAction();
  const { run: runQuiet } = useAction();
  const { shown, current, change, commit, unsaved } = useSetDrafts();
  const [exercises, applyChange] = useOptimistic(session.exercises, applySessionChange);
  const [picker, setPicker] = useState<{ open: boolean; swapped: ActiveExercise | null }>({
    open: false,
    swapped: null,
  });
  const [finishOpen, setFinishOpen] = useState(false);
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [notes, setNotes] = useState(session.notes);
  const sentNotes = useRef(session.notes);

  const sessionId = session.id;
  const allSets = exercises.flatMap((exercise) => exercise.sets);
  const drafts = allSets.map(shown);
  const totals = sumDrafts(drafts);
  const unsavedSets = allSets.filter((set) => unsaved.has(set.id));

  function toggleSet(set: ActiveSet, exercise: ActiveExercise): boolean {
    const draft = current(set);
    if (!draft.completed && !canComplete(draft)) {
      const field = parseReps(draft.reps) ? "weight" : "reps";
      toast.error(field === "reps" ? "Wpisz liczbę powtórzeń." : "Popraw ciężar.");
      focusSetInput(set.id, field);
      return false;
    }
    change(set, { completed: !draft.completed });
    commit(set);
    if (!draft.completed) restTimer.start(exercise.restSeconds);
    return true;
  }

  function handleEnter(set: ActiveSet, exercise: ActiveExercise, field: SetField) {
    if (field === "weight") {
      focusSetInput(set.id, "reps");
      return;
    }
    if (!current(set).completed && !toggleSet(set, exercise)) return;
    const next = allSets
      .slice(allSets.indexOf(set) + 1)
      .find((candidate) => !current(candidate).completed);
    if (next) focusSetInput(next.id, "weight");
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  const setActions = (exercise: ActiveExercise) => (set: ActiveSet): SetRowActions => ({
    onChange: (patch) => change(set, patch),
    onCommit: () => commit(set),
    onToggle: () => toggleSet(set, exercise),
    onToggleWarmup: () => {
      change(set, { isWarmup: !current(set).isWarmup });
      commit(set);
    },
    onEnter: (field) => handleEnter(set, exercise, field),
    onMoveFocus: (field, offset) => {
      const target = allSets[allSets.indexOf(set) + offset];
      if (target) focusSetInput(target.id, field);
    },
    onUsePrevious: ({ weightKg, reps }) => {
      const { completed, isWarmup } = current(set);
      const { weight, reps: repsText } = toDraft({ weightKg, reps, completed, isWarmup });
      change(set, { weight, reps: repsText });
      commit(set);
    },
    onRemove: () =>
      runQuiet(
        () => {
          applyChange({ kind: "remove-set", setId: set.id });
          return removeSet({ setId: set.id });
        },
        { success: "Usunięto serię.", undo: restoreSets },
      ),
  });

  /** Rozgrzewka: połowa ciężaru roboczego, za poprzednią rozgrzewką. Robocza: kopia ostatniej. */
  function handleAddSet({ exerciseId, sets }: ActiveExercise, isWarmup: boolean) {
    const working = sets.filter((set) => !current(set).isWarmup);
    const source = isWarmup ? working[0] : (working.at(-1) ?? sets.at(-1));
    const { weightKg, reps } = (source && (parseDraft(current(source)) ?? source)) ?? {
      weightKg: 0,
      reps: 0,
    };
    const set: ActiveSet = {
      id: newSetId(),
      weightKg: isWarmup ? Math.round(weightKg / 5) * 2.5 : weightKg,
      reps,
      completed: false,
      isWarmup,
    };
    const index = isWarmup ? sets.findLastIndex((item) => current(item).isWarmup) + 1 : sets.length;
    runQuiet(() => {
      applyChange({ kind: "add-set", exerciseId, index, set });
      return addSet({
        setId: set.id,
        sessionId,
        exerciseId,
        weightKg: set.weightKg,
        reps,
        isWarmup,
      });
    });
  }

  function moveExercise(exerciseId: string, offset: 1 | -1) {
    const exerciseIds = exercises.map((exercise) => exercise.exerciseId);
    const from = exerciseIds.indexOf(exerciseId);
    exerciseIds.splice(from, 1);
    exerciseIds.splice(from + offset, 0, exerciseId);
    runQuiet(() => {
      applyChange({ kind: "reorder", exerciseIds });
      return reorderSessionExercises({ sessionId, exerciseIds });
    });
    // Po renderze: przesunięte ćwiczenie ma zostać na ekranie.
    setTimeout(
      () => document.getElementById(`card-${exerciseId}`)?.scrollIntoView({ block: "nearest" }),
      50,
    );
  }

  const exerciseActions = (exercise: ActiveExercise): ExerciseActions => ({
    onMove: (offset) => moveExercise(exercise.exerciseId, offset),
    onSwap: () => setPicker({ open: true, swapped: exercise }),
    onAddSet: (isWarmup) => handleAddSet(exercise, isWarmup),
    onRemove: () => {
      const { exerciseId } = exercise;
      runQuiet(
        () => {
          applyChange({ kind: "remove-exercise", exerciseId });
          return removeSessionExercise({ sessionId, exerciseId });
        },
        { success: `Usunięto: ${exercise.name}.`, undo: restoreSets },
      );
    },
  });

  function pickExercise({ id, name }: ExerciseOption) {
    const { swapped } = picker;
    if (swapped) {
      run(
        () =>
          swapSessionExercise({ sessionId, exerciseId: swapped.exerciseId, newExerciseId: id }),
        { success: `Zamieniono na: ${name}.` },
      );
    } else {
      run(() => addSessionExercise({ sessionId, exerciseId: id }), {
        success: `Dodano: ${name}.`,
      });
    }
  }

  function requestFinish() {
    const invalid = allSets.find((set) => current(set).completed && !canComplete(current(set)));
    if (invalid) {
      toast.error("Popraw zaznaczone na czerwono wartości w zaliczonych seriach.");
      focusSetInput(invalid.id, parseReps(current(invalid).reps) ? "weight" : "reps");
      return;
    }
    setFinishOpen(true);
  }

  function finish(completeUnticked: boolean) {
    const sets = allSets.map((set) => {
      const draft = current(set);
      const { weightKg, reps } = parseDraft(draft) ?? set;
      const completed = draft.completed || (completeUnticked && canComplete(draft));
      return { setId: set.id, weightKg, reps, completed, isWarmup: draft.isWarmup };
    });
    runFinish(() => finishWorkout({ sessionId, notes, sets }), {
      onSuccess: (result) => {
        setFinishOpen(false);
        restTimer.skip();
        window.scrollTo(0, 0);
        onFinished(result);
      },
    });
  }

  function saveNotes() {
    const value = notes.trim();
    if (value === sentNotes.current) return;
    const previous = sentNotes.current;
    sentNotes.current = value;
    runQuiet(() => saveSessionNotes({ sessionId, notes: value }), {
      onError: () => {
        sentNotes.current = previous;
      },
    });
  }

  const status = {
    startedAtMs: session.startedAtMs,
    totals,
    unsavedCount: unsavedSets.length,
    onRetry: () => unsavedSets.forEach(commit),
    onFinish: requestFinish,
  };
  const addExerciseButton = (
    <Button
      variant="outline"
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() => setPicker({ open: true, swapped: null })}
    >
      <Plus aria-hidden />
      {pending ? "Zapisywanie…" : "Dodaj ćwiczenie"}
    </Button>
  );

  return (
    // Wysokość ekranu bez nagłówka, zakładek i odstępów: przy krótkiej treści pasek
    // też zostaje na dole, pod kciukiem.
    <div className="flex min-h-[calc(100dvh-var(--bottom-nav)-10rem)] flex-col gap-4 md:min-h-[calc(100dvh-10.5rem)] xl:min-h-0">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-3 md:space-y-4">
          <div className="flex min-h-8 flex-wrap items-center gap-x-3">
            <h2 className="text-lg font-semibold break-words">{session.name}</h2>
            {session.date !== today && (
              <span className="text-sm text-carbs">rozpoczęty: {formatDayLong(session.date)}</span>
            )}
            <span className="-mr-2.5 ml-auto">
              <WakeLockToggle />
            </span>
          </div>

          {exercises.map((exercise, index) => (
            <ExerciseCard
              key={exercise.exerciseId}
              exercise={exercise}
              isFirst={index === 0}
              isLast={index === exercises.length - 1}
              pending={pending}
              shown={shown}
              setActions={setActions(exercise)}
              actions={exerciseActions(exercise)}
            />
          ))}
          {exercises.length === 0 ? (
            <EmptyState
              icon={Dumbbell}
              title="Od czego zaczynasz?"
              description="Dodaj pierwsze ćwiczenie. Serie wypełnią się wynikami z ostatniego razu."
              className="rounded-xl border bg-card"
            >
              {addExerciseButton}
            </EmptyState>
          ) : (
            addExerciseButton
          )}
        </div>

        <aside aria-label="Licznik i notatki" className="min-w-0 space-y-4 xl:sticky xl:top-20">
          <div className="space-y-4 max-xl:hidden">
            <WorkoutSummary {...status} />
            <section aria-label="Przerwa" className="rounded-xl border bg-card p-4">
              <RestTimerPanel />
            </section>
          </div>
          <section className="rounded-xl border bg-card p-4">
            <Label htmlFor="session-notes" className="mb-1.5">
              Notatki
            </Label>
            <Textarea
              id="session-notes"
              value={notes}
              maxLength={2000}
              placeholder="Samopoczucie, technika, uwagi"
              className="max-h-48"
              onChange={(event) => setNotes(event.target.value)}
              onBlur={saveNotes}
            />
            <Button
              variant="ghost"
              className="mt-2 w-full text-destructive hover:text-destructive"
              disabled={finishing}
              onClick={() => setAbandonOpen(true)}
            >
              Porzuć trening
            </Button>
          </section>
        </aside>
      </div>

      <WorkoutBar {...status} />

      <ExercisePicker
        open={picker.open}
        onOpenChange={(open) => setPicker((previous) => ({ ...previous, open }))}
        title={picker.swapped ? `Zamień: ${picker.swapped.name}` : "Dodaj ćwiczenie"}
        description={
          picker.swapped?.sets.some((set) => shown(set).completed)
            ? "Zaliczone serie zostaną, zamienisz tylko pozostałe."
            : "Serie wypełnią się wynikami z ostatniego razu."
        }
        exercises={options}
        excludedIds={exercises.map((exercise) => exercise.exerciseId)}
        suggestedGroup={picker.swapped?.muscleGroup}
        onPick={pickExercise}
      />
      <FinishDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        startedAtMs={session.startedAtMs}
        totals={totals}
        doneCount={drafts.filter((draft) => draft.completed).length}
        unticked={exercises.flatMap((exercise) => {
          const left = exercise.sets.map(shown).filter((draft) => !draft.completed);
          return left.length === 0
            ? []
            : {
                exerciseName: exercise.name,
                count: left.length,
                completable: left.filter(canComplete).length,
              };
        })}
        pending={finishing}
        onFinish={finish}
        onAbandon={() => {
          setFinishOpen(false);
          setAbandonOpen(true);
        }}
      />
      <ConfirmDialog
        open={abandonOpen}
        onOpenChange={setAbandonOpen}
        title="Porzucić trening?"
        description="Trening i wszystkie wpisane serie znikną na stałe. Nie trafią do historii."
        confirmLabel="Porzuć trening"
        onConfirm={() =>
          runFinish(() => abandonWorkout({ sessionId }), {
            success: "Trening porzucony.",
            onSuccess: () => restTimer.skip(),
          })
        }
      />
    </div>
  );
}
