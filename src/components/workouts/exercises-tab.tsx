"use client";

import { useState } from "react";
import { Dumbbell, Pencil, Plus, SearchX, Trash2 } from "lucide-react";
import { deleteExercise } from "@/actions/workouts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { plural } from "@/lib/format";
import type { ExerciseListItem } from "@/lib/workout-queries";
import { ExerciseForm } from "./exercise-form";
import { formatKg, normalizeSearch } from "./workout-format";

const ALL_GROUPS = "Wszystkie partie";

export function ExercisesTab({ exercises }: { exercises: ExerciseListItem[] }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(ALL_GROUPS);
  const [edited, setEdited] = useState<ExerciseListItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const usedGroups = [...new Set(exercises.map((exercise) => exercise.muscleGroup))];
  // Po usunięciu ostatniego ćwiczenia z partii filtr wraca do całej listy.
  const activeGroup = usedGroups.includes(group) ? group : ALL_GROUPS;
  const needle = normalizeSearch(query);
  const visible = exercises.filter(
    (exercise) =>
      (activeGroup === ALL_GROUPS || exercise.muscleGroup === activeGroup) &&
      normalizeSearch(exercise.name).includes(needle),
  );

  function openForm(exercise: ExerciseListItem | null) {
    setEdited(exercise);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      {exercises.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex">
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Szukaj ćwiczenia"
            aria-label="Szukaj ćwiczenia"
            className="col-span-2 sm:w-72"
          />
          <Select value={activeGroup} onValueChange={(value) => setGroup(value ?? ALL_GROUPS)}>
            <SelectTrigger aria-label="Filtruj według partii mięśniowej" className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[ALL_GROUPS, ...usedGroups].map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button className="sm:ml-auto" onClick={() => openForm(null)}>
            <Plus aria-hidden />
            Nowe ćwiczenie
          </Button>
        </div>
      )}

      <div className="rounded-xl border bg-card">
        {exercises.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="Baza ćwiczeń jest pusta"
            description="Dodaj ćwiczenia, które robisz. Zbudujesz z nich plany i zapiszesz treningi."
          >
            <Button onClick={() => openForm(null)}>Dodaj pierwsze ćwiczenie</Button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Brak pasujących ćwiczeń"
            description="Zmień szukaną nazwę lub partię albo dodaj nowe ćwiczenie."
          >
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setGroup(ALL_GROUPS);
              }}
            >
              Wyczyść filtry
            </Button>
          </EmptyState>
        ) : (
          <ExerciseTable exercises={visible} onEdit={openForm} />
        )}
      </div>

      <Dialog open={formOpen} onOpenChange={(open) => setFormOpen(open)}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <ExerciseForm
            exercise={edited}
            initialName={query.trim()}
            initialGroup={activeGroup === ALL_GROUPS ? undefined : activeGroup}
            usedGroups={usedGroups}
            onSaved={() => setFormOpen(false)}
            onCancel={() => setFormOpen(false)}
          >
            {edited && <DeleteExercise exercise={edited} onDeleted={() => setFormOpen(false)} />}
          </ExerciseForm>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Tabela, która na telefonie układa wiersze w karty; cały wiersz otwiera edycję. */
function ExerciseTable({ exercises, onEdit }: {
  exercises: ExerciseListItem[];
  onEdit: (exercise: ExerciseListItem) => void;
}) {
  return (
    <table className="w-full text-sm max-md:block">
      <thead className="max-md:hidden">
        <tr className="border-b text-left text-xs text-muted-foreground *:px-3 *:py-2 *:font-normal">
          <th scope="col" className="pl-4!">Ćwiczenie</th>
          <th scope="col">Partia</th>
          <th scope="col" className="text-right">Maks. ciężar</th>
          <th scope="col" className="text-right">Szac. 1RM</th>
          <th scope="col" className="w-10">
            <span className="sr-only">Edycja</span>
          </th>
        </tr>
      </thead>
      <tbody className="max-md:block">
        {exercises.map((exercise) => {
          const { best } = exercise;
          return (
            <tr
              key={exercise.id}
              className="relative border-b last:border-b-0 hover:bg-muted/40 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:px-4 max-md:py-3 md:*:px-3 md:*:py-2"
            >
              <td className="md:pl-4!">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="text-left font-medium break-words outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                  onClick={() => onEdit(exercise)}
                >
                  {exercise.name}
                </button>
                {exercise.notes && (
                  <p className="max-w-prose text-xs break-words text-muted-foreground">
                    {exercise.notes}
                  </p>
                )}
              </td>
              <td className="text-muted-foreground max-md:col-start-1 max-md:text-xs">
                {exercise.muscleGroup}
              </td>
              <td className="text-right tabular-nums max-md:col-start-2 max-md:row-start-1">
                {best && best.maxWeightKg > 0 ? formatKg(best.maxWeightKg) : "–"}
              </td>
              <td className="text-right tabular-nums max-md:col-start-2 max-md:row-start-2 max-md:text-xs max-md:text-muted-foreground">
                {best && best.best1RmKg > 0 && (
                  <>
                    <span className="md:hidden">1RM </span>
                    {formatKg(best.best1RmKg, 1)}
                  </>
                )}
                {!(best && best.best1RmKg > 0) && <span className="max-md:hidden">–</span>}
              </td>
              <td className="text-muted-foreground max-md:hidden">
                <Pencil className="size-4" aria-hidden />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DeleteExercise({ exercise, onDeleted }: {
  exercise: ExerciseListItem;
  onDeleted: () => void;
}) {
  const { pending, run } = useAction();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { setCount, planCount } = exercise;

  if (setCount > 0) {
    return (
      <p className="rounded-lg border px-3 py-2 text-muted-foreground">
        Nie można usunąć: ma {setCount}{" "}
        {plural(setCount, "zapisaną serię", "zapisane serie", "zapisanych serii")} w treningach, a bez
        niego zniknęłyby z historii i wykresów. Możesz zmienić nazwę.
      </p>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 aria-hidden />
        Usuń ćwiczenie
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Usunąć ćwiczenie „${exercise.name}”?`}
        description={
          planCount > 0
            ? `Zniknie też z ${planCount} ${plural(planCount, "planu", "planów", "planów")}. Tego nie da się cofnąć.`
            : "Nie ma zapisanych serii. Tego nie da się cofnąć."
        }
        confirmLabel="Usuń ćwiczenie"
        onConfirm={() =>
          run(() => deleteExercise({ exerciseId: exercise.id }), {
            success: "Ćwiczenie usunięte.",
            onSuccess: onDeleted,
          })
        }
      />
    </>
  );
}
