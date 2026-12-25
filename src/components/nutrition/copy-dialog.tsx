"use client";

import { useState } from "react";
import { RotateCw } from "lucide-react";
import { copyFoodLogs, deleteFoodLogs } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import { addDays, isDateString, type DateString } from "@/lib/date";
import { sumMacros } from "@/lib/fitness";
import { formatNumber, plural } from "@/lib/format";
import type { DiaryEntry } from "@/lib/nutrition-queries";
import { dayLabel } from "./day-label";
import { MacroLine } from "./macro-line";
import { MealPicker } from "./meal-picker";
import { MAX_DATE, MEALS, mealLabel, MIN_DATE } from "./meals";
import { formatGrams } from "./portion";
import { useDayEntries } from "./use-day-entries";
import { useDialogFocus } from "./use-dialog-focus";

const entriesLabel = (count: number) => `${count} ${plural(count, "wpis", "wpisy", "wpisów")}`;

/** Kopiuje posiłek (z `mealType`) albo cały dzień z wybranej daty, z podglądem. */
export function CopyDialog({
  date, today, mealType, onClose,
}: {
  date: DateString;
  today: DateString;
  mealType: MealType | null;
  onClose: () => void;
}) {
  const { pending, run } = useAction();
  const dialogFocus = useDialogFocus();
  const [fromDate, setFromDate] = useState(addDays(date, -1));
  const [fromMeal, setFromMeal] = useState(mealType);
  const { entries, error, retry } = useDayEntries(fromDate);

  const source = entries?.filter((entry) => fromMeal === null || entry.mealType === fromMeal) ?? [];
  const isSameSource = fromDate === date && fromMeal === mealType;
  const suggestions = [addDays(date, -1), addDays(date, -2), addDays(date, -7)];

  function copy() {
    if (pending || source.length === 0 || isSameSource) return;
    const meals = fromMeal !== null && mealType !== null ? { from: fromMeal, to: mealType } : undefined;
    run(() => copyFoodLogs({ fromDate, toDate: date, meals }), {
      success: ({ ids }) => `Skopiowano ${entriesLabel(ids.length)}`,
      undo: ({ ids }) => deleteFoodLogs({ ids }),
      onSuccess: onClose,
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...dialogFocus} className="sm:max-w-md">
        <form
          className="grid min-w-0 gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            copy();
          }}
        >
          <DialogHeader>
            <DialogTitle>{mealType === null ? "Kopiuj cały dzień" : "Kopiuj posiłek"}</DialogTitle>
            <DialogDescription>
              Wpisy trafią do: {mealType !== null && `${mealLabel(mealType)}, `}
              {dayLabel(date, today).toLowerCase()}. To, co już tam jest, zostanie.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="copy-date">Z dnia</Label>
            <Input
              id="copy-date"
              type="date"
              min={MIN_DATE}
              max={MAX_DATE}
              value={fromDate}
              onChange={(event) => {
                const { value } = event.target;
                if (isDateString(value) && value >= MIN_DATE && value <= MAX_DATE) setFromDate(value);
              }}
              className="tabular-nums"
            />
            <div role="group" aria-label="Szybki wybór dnia" className="flex gap-1.5">
              {suggestions.map((day) => (
                <Button
                  key={day}
                  variant="outline"
                  size="sm"
                  aria-pressed={day === fromDate}
                  className="min-w-0 flex-1 px-1 aria-pressed:border-heat-3 aria-pressed:bg-heat-1/50"
                  onClick={() => setFromDate(day)}
                >
                  {dayLabel(day, today)}
                </Button>
              ))}
            </div>
          </div>
          {fromMeal !== null && (
            <MealPicker label="Z posiłku" value={fromMeal} onChange={setFromMeal} />
          )}
          <div className="max-h-56 min-h-24 overflow-y-auto overscroll-contain rounded-md border bg-background px-3 py-2">
            {isSameSource ? (
              <p className="text-muted-foreground">To ten sam dzień. Wybierz inny, żeby coś skopiować.</p>
            ) : error ? (
              <div role="alert" className="flex items-center justify-between gap-2">
                <p>{error}</p>
                <Button variant="outline" size="sm" onClick={retry}>
                  <RotateCw aria-hidden />
                  Ponów
                </Button>
              </div>
            ) : entries === null ? (
              <p role="status" className="text-muted-foreground">
                Wczytuję…
              </p>
            ) : source.length === 0 ? (
              <p role="status" className="text-muted-foreground">
                {fromMeal === null
                  ? `${dayLabel(fromDate, today)}: brak wpisów. Wybierz inny dzień.`
                  : `${dayLabel(fromDate, today)}, ${mealLabel(fromMeal)}: brak wpisów. Wybierz inny dzień lub posiłek.`}
              </p>
            ) : (
              <CopyPreview entries={source} grouped={fromMeal === null} />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Anuluj
            </Button>
            <Button type="submit" disabled={pending || source.length === 0 || isSameSource}>
              {source.length > 0 && !isSameSource ? `Skopiuj ${entriesLabel(source.length)}` : "Skopiuj"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CopyPreview({ entries, grouped }: { entries: readonly DiaryEntry[]; grouped: boolean }) {
  const groups = grouped
    ? MEALS.map(({ type, label }) => ({
        label,
        entries: entries.filter((entry) => entry.mealType === type),
      })).filter((group) => group.entries.length > 0)
    : [{ label: null, entries }];
  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div key={group.label}>
          {group.label && <p className="text-xs text-muted-foreground">{group.label}</p>}
          <ul>
            {group.entries.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-3 py-0.5">
                <span className="min-w-0 truncate">{entry.productNameSnapshot}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {entry.grams === null
                    ? `${formatNumber(entry.kcal)} kcal`
                    : formatGrams(entry.grams)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="flex justify-between gap-3 border-t pt-2">
        <span>Razem</span>
        <MacroLine macros={sumMacros(entries)} />
      </p>
    </div>
  );
}
