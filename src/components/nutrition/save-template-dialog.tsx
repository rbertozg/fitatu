"use client";

import { useState } from "react";
import { saveSectionAsTemplate } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import { formatDayShort, type DateString } from "@/lib/date";
import { mealLabel } from "./meals";

/** Zapisuje produkty jednej sekcji dziennika jako posiłek do ponownego użycia. */
export function SaveTemplateDialog({
  date, mealType, onClose,
}: {
  date: DateString;
  mealType: MealType;
  onClose: () => void;
}) {
  const { pending, run } = useAction();
  const [name, setName] = useState(`${mealLabel(mealType)} ${formatDayShort(date)}`);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            run(() => saveSectionAsTemplate({ date, mealType, name }), {
              success: ({ skipped }) =>
                skipped > 0
                  ? `Zapisano posiłek. Pominięto wpisy bez produktu w bazie: ${skipped}`
                  : "Zapisano posiłek",
              onSuccess: onClose,
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>Zapisz jako posiłek</DialogTitle>
            <DialogDescription>
              Znajdziesz go potem w zakładce „Posiłki” przy dodawaniu.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="section-template-name">Nazwa posiłku</Label>
            <Input
              id="section-template-name"
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
              onFocus={(event) => event.target.select()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Anuluj
            </Button>
            <Button type="submit" disabled={pending}>
              Zapisz posiłek
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
