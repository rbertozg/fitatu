"use client";

import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { updateFoodLog, updateQuickEntry } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import type { Macros } from "@/lib/fitness";
import type { DiaryEntry } from "@/lib/nutrition-queries";
import { MacroLine } from "./macro-line";
import { MealPicker } from "./meal-picker";
import { toInputValue } from "./meals";
import { draftFromGrams, gramsFromDraft } from "./portion";
import { PortionField } from "./portion-field";
import { isQuickDraftEmpty, parseQuickDraft, QuickEntryFields } from "./quick-entry-fields";

const scaleEntry = (entry: DiaryEntry, ratio: number): Macros => ({
  kcal: entry.kcal * ratio,
  proteinG: entry.proteinG * ratio,
  carbsG: entry.carbsG * ratio,
  fatG: entry.fatG * ratio,
});

/** Edycja wpisu: porcja (albo kalorie i makro szybkiego wpisu) i przeniesienie do innego posiłku. */
export function EntryDialog({
  entry, onDelete, onClose,
}: {
  entry: DiaryEntry;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader className="pr-10">
          <DialogTitle className="leading-snug break-words">{entry.productNameSnapshot}</DialogTitle>
          <DialogDescription className="sr-only">Edycja wpisu w dzienniku</DialogDescription>
        </DialogHeader>
        {entry.grams === null ? (
          <QuickEntryEditor entry={entry} onDelete={onDelete} onClose={onClose} />
        ) : (
          <PortionEditor entry={entry} grams={entry.grams} onDelete={onDelete} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PortionEditor({
  entry, grams: savedGrams, onDelete, onClose,
}: {
  entry: DiaryEntry;
  grams: number;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { pending, run } = useAction();
  const [mealType, setMealType] = useState(entry.mealType);
  const [draft, setDraft] = useState(() => draftFromGrams(entry, savedGrams));
  const grams = gramsFromDraft(entry, draft);

  return (
    <EditorForm
      mealType={mealType}
      onMealTypeChange={setMealType}
      disabled={pending || grams === null}
      onDelete={onDelete}
      onSubmit={() => {
        if (grams === null) return;
        run(() => updateFoodLog({ id: entry.id, mealType, grams }), { onSuccess: onClose });
      }}
    >
      <PortionField serving={entry} draft={draft} onChange={setDraft} />
      <output aria-label="Wartości odżywcze porcji">
        <MacroLine
          macros={scaleEntry(entry, (grams ?? 0) / savedGrams)}
          grams={grams}
          decimals={1}
          className="text-sm"
        />
      </output>
    </EditorForm>
  );
}

function QuickEntryEditor({
  entry, onDelete, onClose,
}: {
  entry: DiaryEntry;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { pending, run } = useAction();
  const [mealType, setMealType] = useState(entry.mealType);
  const [draft, setDraft] = useState({
    name: entry.productNameSnapshot,
    kcal: toInputValue(entry.kcal),
    proteinG: toInputValue(entry.proteinG),
    carbsG: toInputValue(entry.carbsG),
    fatG: toInputValue(entry.fatG),
  });

  return (
    <EditorForm
      mealType={mealType}
      onMealTypeChange={setMealType}
      disabled={pending || isQuickDraftEmpty(draft)}
      onDelete={onDelete}
      onSubmit={() =>
        run(() => updateQuickEntry({ id: entry.id, mealType, ...parseQuickDraft(draft) }), {
          onSuccess: onClose,
        })
      }
    >
      <QuickEntryFields draft={draft} onChange={setDraft} />
    </EditorForm>
  );
}

function EditorForm({
  mealType, onMealTypeChange, disabled, onDelete, onSubmit, children,
}: {
  mealType: MealType;
  onMealTypeChange: (mealType: MealType) => void;
  disabled: boolean;
  onDelete: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <form
      className="grid min-w-0 gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled) onSubmit();
      }}
    >
      {children}
      <MealPicker value={mealType} onChange={onMealTypeChange} />
      <DialogFooter>
        <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={onDelete}>
          <Trash2 aria-hidden />
          Usuń wpis
        </Button>
        <Button type="submit" disabled={disabled}>
          Zapisz
        </Button>
      </DialogFooter>
    </form>
  );
}
