"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Macros } from "@/lib/fitness";
import { formatNumber, parseDecimal } from "@/lib/format";
import { kcalFromMacros } from "./meals";

export type QuickDraft = Record<"name" | keyof Macros, string>;

export const EMPTY_QUICK_DRAFT: QuickDraft = { name: "", kcal: "", proteinG: "", carbsG: "", fatG: "" };

const MACRO_FIELDS = [
  { key: "proteinG", label: "Białko" },
  { key: "carbsG", label: "Węglow." },
  { key: "fatG", label: "Tłuszcz" },
] as const;

/** Puste pole to zero, a błędna liczba (`NaN`) trafia do walidacji na serwerze. */
const amount = (text: string) => (text.trim() === "" ? 0 : (parseDecimal(text) ?? Number.NaN));

/** Puste kalorie są liczone z makro. */
export function parseQuickDraft(draft: QuickDraft): Macros & { name: string } {
  const macros = {
    proteinG: amount(draft.proteinG),
    carbsG: amount(draft.carbsG),
    fatG: amount(draft.fatG),
  };
  const kcal = draft.kcal.trim() === "" ? kcalFromMacros(macros) : amount(draft.kcal);
  return { name: draft.name, kcal, ...macros };
}

export const isQuickDraftEmpty = ({ kcal, proteinG, carbsG, fatG }: QuickDraft) =>
  [kcal, proteinG, carbsG, fatG].every((text) => text.trim() === "");

/** Pola wpisu bez produktu; wspólne dla dodawania i edycji. */
export function QuickEntryFields({
  draft, onChange,
}: {
  draft: QuickDraft;
  onChange: (draft: QuickDraft) => void;
}) {
  const id = useId();
  const computed = parseQuickDraft({ ...draft, kcal: "" }).kcal;
  const update = (key: keyof QuickDraft, value: string) => onChange({ ...draft, [key]: value });

  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-kcal`}>Kalorie (kcal)</Label>
        <Input
          id={`${id}-kcal`}
          inputMode="decimal"
          autoComplete="off"
          placeholder={computed > 0 ? `${formatNumber(computed)} (z makro)` : "Np. 450"}
          value={draft.kcal}
          onChange={(event) => update("kcal", event.target.value)}
          className="tabular-nums"
        />
      </div>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="sr-only">Makroskładniki, opcjonalnie</legend>
        {MACRO_FIELDS.map(({ key, label }) => (
          <div key={key} className="grid gap-1.5">
            <Label htmlFor={`${id}-${key}`} className="whitespace-nowrap">
              {label} (g)
            </Label>
            <Input
              id={`${id}-${key}`}
              inputMode="decimal"
              autoComplete="off"
              value={draft[key]}
              onChange={(event) => update(key, event.target.value)}
              className="tabular-nums"
            />
          </div>
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-name`}>
          Nazwa <span className="font-normal text-muted-foreground">(opcjonalnie)</span>
        </Label>
        <Input
          id={`${id}-name`}
          autoComplete="off"
          maxLength={120}
          placeholder="Szybki wpis"
          value={draft.name}
          onChange={(event) => update("name", event.target.value)}
        />
      </div>
    </div>
  );
}
