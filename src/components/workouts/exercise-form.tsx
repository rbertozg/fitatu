"use client";

import { useState, type ReactNode } from "react";
import { saveExercise } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import type { ExerciseOption } from "@/lib/workout-queries";
import { MUSCLE_GROUPS } from "./workout-format";

/** Treść okna dodawania i edycji ćwiczenia. */
export function ExerciseForm({
  exercise, initialName = "", initialGroup, usedGroups, onSaved, onCancel, children,
}: {
  exercise: (ExerciseOption & { notes: string }) | null;
  initialName?: string;
  initialGroup?: string;
  usedGroups: readonly string[];
  onSaved: (saved: ExerciseOption) => void;
  onCancel: () => void;
  /** Dodatkowa treść pod polami, np. usuwanie. */
  children?: ReactNode;
}) {
  const { pending, run } = useAction();
  const groups = [...new Set<string>([...MUSCLE_GROUPS, ...usedGroups])];
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [muscleGroup, setMuscleGroup] = useState(exercise?.muscleGroup ?? initialGroup ?? groups[0]);
  const [notes, setNotes] = useState(exercise?.notes ?? "");

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        run(() => saveExercise({ id: exercise?.id ?? null, name, muscleGroup, notes }), {
          success: exercise ? "Zapisano zmiany." : "Dodano ćwiczenie do bazy.",
          onSuccess: onSaved,
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{exercise ? "Edytuj ćwiczenie" : "Nowe ćwiczenie"}</DialogTitle>
        <DialogDescription>
          {exercise
            ? "Zmiana nazwy obejmie też plany i historię."
            : "Trafi do bazy i będzie dostępne w planach i treningach."}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="exercise-name">Nazwa</Label>
        <Input
          id="exercise-name"
          autoFocus={!exercise}
          required
          maxLength={100}
          autoComplete="off"
          placeholder="np. Wyciskanie hantli leżąc"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exercise-group">Partia mięśniowa</Label>
        <Select value={muscleGroup} onValueChange={(value) => setMuscleGroup(value ?? groups[0])}>
          <SelectTrigger id="exercise-group" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groups.map((group) => (
              <SelectItem key={group} value={group}>
                {group}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exercise-notes">Notatki (opcjonalnie)</Label>
        <Textarea
          id="exercise-notes"
          maxLength={500}
          className="max-h-40"
          placeholder="Ustawienie maszyny, chwyt, technika"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
      {children}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Anuluj
        </Button>
        <Button type="submit" disabled={pending || !name.trim()}>
          {exercise ? "Zapisz" : "Dodaj ćwiczenie"}
        </Button>
      </DialogFooter>
    </form>
  );
}
