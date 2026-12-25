"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ExerciseOption } from "@/lib/workout-queries";
import { ExerciseForm } from "./exercise-form";
import { normalizeSearch } from "./workout-format";

interface PickerProps {
  title: string;
  description: string;
  exercises: readonly ExerciseOption[];
  excludedIds: readonly string[];
  /** Ta partia mięśni na górze listy (zamiana ćwiczenia). */
  suggestedGroup?: string;
  /** Pozwala dodać kilka ćwiczeń z rzędu. */
  keepOpen?: boolean;
  onPick: (exercise: ExerciseOption) => void;
}

export function ExercisePicker({ open, onOpenChange, ...props }: PickerProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent
        ref={popup}
        showCloseButton={false}
        className="sm:max-w-md"
        // Na telefonie klawiatura zasłoniłaby listę, zanim zdążysz na nią spojrzeć.
        initialFocus={() => (matchMedia("(pointer: coarse)").matches ? popup.current : true)}
      >
        <PickerContent {...props} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PickerContent({
  title, description, exercises, excludedIds, suggestedGroup, keepOpen = false, onPick, onClose,
}: PickerProps & { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const needle = normalizeSearch(query);
  const visible = exercises.filter(
    (exercise) =>
      !excludedIds.includes(exercise.id) &&
      normalizeSearch(`${exercise.name} ${exercise.muscleGroup}`).includes(needle),
  );
  const suggested = visible.filter((exercise) => exercise.muscleGroup === suggestedGroup);
  const others = visible.filter((exercise) => exercise.muscleGroup !== suggestedGroup);

  function pick(exercise: ExerciseOption) {
    onPick(exercise);
    if (!keepOpen) onClose();
  }

  /** Strzałki chodzą po liście, a z pierwszej pozycji wracają do wyszukiwarki. */
  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...(list.current?.querySelectorAll("button") ?? [])];
    const index = items.findIndex((item) => item === document.activeElement);
    const next = index + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0) list.current?.parentElement?.querySelector("input")?.focus();
    else items[next]?.focus();
    event.preventDefault();
  }

  if (creating) {
    return (
      <ExerciseForm
        exercise={null}
        initialName={query.trim()}
        initialGroup={suggestedGroup}
        usedGroups={exercises.map((exercise) => exercise.muscleGroup)}
        onCancel={() => setCreating(false)}
        onSaved={(saved) => {
          setCreating(false);
          setQuery("");
          pick(saved);
        }}
      />
    );
  }

  const row = (exercise: ExerciseOption) => (
    <li key={exercise.id}>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11 pointer-coarse:text-base"
        onClick={() => pick(exercise)}
      >
        <span className="min-w-0 break-words">{exercise.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{exercise.muscleGroup}</span>
      </button>
    </li>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <Input
        type="search"
        value={query}
        placeholder="Szukaj po nazwie lub partii"
        aria-label="Szukaj ćwiczenia"
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const first = suggested[0] ?? others[0];
            if (needle && first) pick(first);
          } else moveFocus(event);
        }}
      />
      <div ref={list} className="-mx-1 max-h-[50dvh] overflow-y-auto px-1" onKeyDown={moveFocus}>
        {suggested.length > 0 && (
          <>
            <h3 className="px-2 pt-1 pb-1 text-xs text-muted-foreground">Ta sama partia</h3>
            <ul>{suggested.map(row)}</ul>
            {others.length > 0 && (
              <h3 className="mt-2 border-t px-2 pt-3 pb-1 text-xs text-muted-foreground">
                Pozostałe
              </h3>
            )}
          </>
        )}
        <ul>{others.map(row)}</ul>
        {visible.length === 0 && (
          <p className="px-2 py-4 text-center text-muted-foreground">
            {needle
              ? "Nie ma takiego ćwiczenia w bazie."
              : exercises.length === 0
                ? "Baza ćwiczeń jest pusta. Dodaj pierwsze."
                : "Wszystkie ćwiczenia z bazy są już na liście."}
          </p>
        )}
      </div>
      <Button variant="outline" className="min-w-0" onClick={() => setCreating(true)}>
        <Plus aria-hidden />
        <span className="truncate">
          {needle ? `Dodaj „${query.trim()}” do bazy` : "Dodaj nowe do bazy"}
        </span>
      </Button>
      <DialogClose render={<Button variant={keepOpen ? "default" : "ghost"} />}>
        {keepOpen ? "Gotowe" : "Anuluj"}
      </DialogClose>
    </>
  );
}
