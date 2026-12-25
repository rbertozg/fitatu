"use client";

import { useState } from "react";
import { addQuickEntry, deleteFoodLogs } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { formatNumber } from "@/lib/format";
import { mealLabel } from "./meals";
import {
  EMPTY_QUICK_DRAFT, isQuickDraftEmpty, parseQuickDraft, QuickEntryFields,
} from "./quick-entry-fields";
import type { AddTarget } from "./use-add-food";

/** Same kalorie i makro, np. obiad w restauracji. */
export function QuickEntryForm({ target: { date, mealType } }: { target: AddTarget }) {
  const { pending, run } = useAction();
  const [draft, setDraft] = useState(EMPTY_QUICK_DRAFT);

  return (
    <form
      aria-label="Szybki wpis"
      className="space-y-3 px-0.5 pb-0.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || isQuickDraftEmpty(draft)) return;
        const values = parseQuickDraft(draft);
        run(() => addQuickEntry({ ...values, date, mealType }), {
          success: `Dodano: ${values.name.trim() || "Szybki wpis"}, ${formatNumber(values.kcal)} kcal`,
          undo: ({ ids }) => deleteFoodLogs({ ids }),
          onSuccess: () => setDraft(EMPTY_QUICK_DRAFT),
        });
      }}
    >
      <p className="text-muted-foreground">
        Bez produktu i gramatury. Puste kalorie policzymy z makro.
      </p>
      <QuickEntryFields draft={draft} onChange={setDraft} />
      <Button type="submit" size="lg" className="w-full" disabled={pending || isQuickDraftEmpty(draft)}>
        Dodaj: {mealLabel(mealType)}
      </Button>
    </form>
  );
}
