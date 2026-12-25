"use client";

import { useState } from "react";
import { ArrowLeft, Copy, ListPlus, MoreVertical, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ExerciseOption } from "@/lib/workout-queries";
import { ExercisePicker } from "./exercise-picker";
import { newRow, type DraftRow, type Editor, type PlanDraft } from "./plan-draft";
import { PlanRow } from "./plan-row";
import { trackBarHeight } from "./track-bar-height";

export function PlanEditor({
  editor, dirty, pending, options, onChange, onSave, onBack, onDuplicate, onDelete, className,
}: {
  editor: Editor;
  dirty: boolean;
  pending: boolean;
  options: ExerciseOption[];
  onChange: (change: (draft: PlanDraft) => PlanDraft) => void;
  onSave: () => void;
  onBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  className?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const { planId, draft } = editor;
  const changeRows = (change: (rows: DraftRow[]) => DraftRow[]) =>
    onChange((current) => ({ ...current, rows: change(current.rows) }));

  function removeRow(row: DraftRow, index: number) {
    changeRows((rows) => rows.filter((item) => item.exerciseId !== row.exerciseId));
    toast(`Usunięto z planu: ${row.name}.`, {
      action: {
        label: "Cofnij",
        onClick: () =>
          changeRows((rows) =>
            rows.some((item) => item.exerciseId === row.exerciseId)
              ? rows
              : rows.toSpliced(index, 0, row),
          ),
      },
    });
  }

  const saveButton = (extra: string) => (
    <Button disabled={pending || !dirty} className={extra} onClick={onSave}>
      <Save aria-hidden />
      Zapisz plan
    </Button>
  );

  return (
    <section
      aria-label="Edytor planu"
      className={cn("@container min-w-0 rounded-xl border bg-card p-4", className)}
      onKeyDown={(event) => {
        // Enter w polu jednowierszowym zapisuje, jak w zwykłym formularzu.
        if (event.key === "Enter" && event.target instanceof HTMLInputElement && dirty && !pending) {
          event.preventDefault();
          onSave();
        }
      }}
    >
      <div className="mb-4 flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 lg:hidden"
          aria-label="Wróć do listy planów"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden />
        </Button>
        <h2 className="mr-auto min-w-0 font-semibold">
          {planId ? "Edycja planu" : "Nowy plan"}
          {dirty && <span className="block text-xs font-normal text-carbs">niezapisane zmiany</span>}
        </h2>
        {planId && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="Opcje planu" />}
            >
              <MoreVertical aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem disabled={pending || dirty} onClick={onDuplicate}>
                <Copy aria-hidden />
                {dirty ? "Duplikuj (najpierw zapisz)" : "Duplikuj plan"}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={pending} onClick={onDelete}>
                <Trash2 aria-hidden />
                Usuń plan
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {saveButton("max-lg:hidden")}
      </div>

      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="plan-name">Nazwa</Label>
          <Input
            id="plan-name"
            value={draft.name}
            maxLength={80}
            autoComplete="off"
            placeholder="np. Góra A"
            onChange={(event) => {
              const name = event.target.value;
              onChange((current) => ({ ...current, name }));
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="plan-description">Opis (opcjonalnie)</Label>
          <Textarea
            id="plan-description"
            value={draft.description}
            maxLength={500}
            rows={1}
            className="min-h-8 py-1 pointer-coarse:min-h-11 pointer-coarse:py-2"
            onChange={(event) => {
              const description = event.target.value;
              onChange((current) => ({ ...current, description }));
            }}
          />
        </div>
      </div>

      <h3 className="mt-5 mb-1 text-sm font-medium">Ćwiczenia</h3>
      {draft.rows.length === 0 ? (
        <EmptyState
          icon={ListPlus}
          title="Plan jest pusty"
          description="Dodaj ćwiczenia w kolejności, w jakiej je robisz."
          className="rounded-lg border border-dashed py-6"
        />
      ) : (
        <>
          <ul className="divide-y">
            {draft.rows.map((row, index) => (
              <PlanRow
                key={row.exerciseId}
                row={row}
                isFirst={index === 0}
                isLast={index === draft.rows.length - 1}
                onChange={(patch) =>
                  changeRows((rows) =>
                    rows.map((item) =>
                      item.exerciseId === row.exerciseId ? { ...item, ...patch } : item,
                    ),
                  )
                }
                onMove={(offset) =>
                  changeRows((rows) => rows.toSpliced(index, 1).toSpliced(index + offset, 0, row))
                }
                onRemove={() => removeRow(row, index)}
              />
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Przerwa „auto” trwa tyle, ile ostatnio wybrano w liczniku treningu.
          </p>
        </>
      )}
      <Button
        variant="outline"
        className="mt-3 w-full @lg:w-auto"
        onClick={() => setPickerOpen(true)}
      >
        <Plus aria-hidden />
        Dodaj ćwiczenie
      </Button>
      {dirty && (
        <div
          ref={trackBarHeight}
          className="sticky bottom-[calc(var(--bottom-nav)+0.5rem)] mt-4 lg:hidden"
        >
          {saveButton("w-full shadow-lg disabled:opacity-100")}
        </div>
      )}

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        keepOpen
        title="Dodaj ćwiczenia"
        description={`W planie: ${draft.rows.length}. Możesz wybrać kilka po kolei.`}
        exercises={options}
        excludedIds={draft.rows.map((row) => row.exerciseId)}
        onPick={(exercise) => changeRows((rows) => [...rows, newRow(exercise)])}
      />
    </section>
  );
}
