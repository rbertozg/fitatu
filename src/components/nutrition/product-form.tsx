"use client";

import { useId, useState } from "react";
import { saveProduct } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { parseDecimal } from "@/lib/format";
import type { ProductItem } from "@/lib/nutrition-queries";
import { toInputValue } from "./meals";

const NUMBER_FIELDS = [
  { key: "kcalPer100g", label: "Kalorie", unit: "kcal" },
  { key: "proteinPer100g", label: "Białko", unit: "g" },
  { key: "carbsPer100g", label: "Węglowodany", unit: "g" },
  { key: "fatPer100g", label: "Tłuszcz", unit: "g" },
] as const;

const SERVING_NAMES = ["sztuka", "porcja", "opakowanie", "kromka", "plaster", "łyżka", "łyżeczka", "szklanka", "garść"];

type NumberKey = (typeof NUMBER_FIELDS)[number]["key"];
type FormValues = Record<NumberKey | "name" | "brand" | "servingName" | "servingGrams", string>;

const valuesOf = (product: ProductItem | undefined, initialName: string): FormValues => {
  const text = (value: number | null | undefined) => (value == null ? "" : toInputValue(value, 2));
  return {
    name: product?.name ?? initialName,
    brand: product?.brand ?? "",
    kcalPer100g: text(product?.kcalPer100g),
    proteinPer100g: text(product?.proteinPer100g),
    carbsPer100g: text(product?.carbsPer100g),
    fatPer100g: text(product?.fatPer100g),
    servingName: product?.servingName ?? "",
    servingGrams: text(product?.servingGrams),
  };
};

/** Puste lub błędne pole trafia do walidacji na serwerze jako `NaN`. */
const numberFrom = (text: string) => parseDecimal(text) ?? Number.NaN;

/** Nowy produkt albo (z `product`) edycja istniejącego. */
export function ProductDialog({
  product, initialName = "", onSaved, onClose,
}: {
  product?: ProductItem;
  initialName?: string;
  onSaved: (product: ProductItem) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const { pending, run } = useAction();
  const [values, setValues] = useState(() => valuesOf(product, initialName));

  const field = (key: keyof FormValues) => ({
    id: `${formId}-${key}`,
    autoComplete: "off",
    value: values[key],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  });

  function submit() {
    if (pending) return;
    run(
      () =>
        saveProduct({
          id: product?.id,
          name: values.name,
          brand: values.brand,
          kcalPer100g: numberFrom(values.kcalPer100g),
          proteinPer100g: numberFrom(values.proteinPer100g),
          carbsPer100g: numberFrom(values.carbsPer100g),
          fatPer100g: numberFrom(values.fatPer100g),
          servingName: values.servingName,
          servingGrams: values.servingGrams.trim() === "" ? null : numberFrom(values.servingGrams),
        }),
      { success: "Zapisano produkt", onSuccess: onSaved },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid min-w-0 gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{product ? "Edytuj produkt" : "Nowy produkt"}</DialogTitle>
            <DialogDescription>
              {product
                ? "Zmiana nie przelicza wpisów, które są już w dzienniku."
                : "Po zapisaniu wybierzesz porcję."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-name`}>Nazwa</Label>
            <Input {...field("name")} maxLength={200} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-brand`}>
              Marka <span className="font-normal text-muted-foreground">(opcjonalnie)</span>
            </Label>
            <Input {...field("brand")} maxLength={120} />
          </div>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="mb-2 text-xs text-muted-foreground">Wartości na 100 g</legend>
            {NUMBER_FIELDS.map(({ key, label, unit }) => (
              <div key={key} className="grid gap-1.5">
                <Label htmlFor={`${formId}-${key}`}>
                  {label} <span className="font-normal text-muted-foreground">({unit})</span>
                </Label>
                <Input {...field(key)} inputMode="decimal" className="tabular-nums" required />
              </div>
            ))}
          </fieldset>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="mb-2 text-xs text-muted-foreground">
              Miara domowa (opcjonalnie), np. sztuka = 56 g
            </legend>
            <div className="grid gap-1.5">
              <Label htmlFor={`${formId}-servingName`}>Nazwa miary</Label>
              <Input {...field("servingName")} maxLength={30} list={`${formId}-servings`} />
              <datalist id={`${formId}-servings`}>
                {SERVING_NAMES.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${formId}-servingGrams`}>
                Masa <span className="font-normal text-muted-foreground">(g)</span>
              </Label>
              <Input {...field("servingGrams")} inputMode="decimal" className="tabular-nums" />
            </div>
          </fieldset>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Anuluj
            </Button>
            <Button type="submit" disabled={pending}>
              Zapisz produkt
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
