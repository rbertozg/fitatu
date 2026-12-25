"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Star } from "lucide-react";
import { favoriteOffProduct, setProductFavorite } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { macrosForGrams } from "@/lib/fitness";
import { formatNumber } from "@/lib/format";
import type { FoodItem, ProductItem } from "@/lib/nutrition-queries";
import { cn } from "@/lib/utils";
import { MacroLine } from "./macro-line";
import { mealLabel } from "./meals";
import { defaultGrams, draftFromGrams, gramsFromDraft } from "./portion";
import { PortionField } from "./portion-field";
import { ProductMenu } from "./product-list";
import { useAddFood, type AddTarget } from "./use-add-food";

/** Porcja wybranego produktu; tu są też gwiazdka, edycja i usuwanie. */
export function LogForm({
  item, target, onAdded, onSaved, onCancel, onEdit, onDelete,
}: {
  item: FoodItem;
  target: AddTarget;
  onAdded: (product: ProductItem) => void;
  /** Produkt się zmienił (gwiazdka), ale nie trafił do dziennika. */
  onSaved: (product: ProductItem) => void;
  onCancel: () => void;
  onEdit: (product: ProductItem) => void;
  onDelete: (product: ProductItem) => void;
}) {
  const favorite = useAction();
  const { pending, add } = useAddFood(target, onAdded);
  const [draft, setDraft] = useState(() => draftFromGrams(item, defaultGrams(item)));
  const inputRef = useRef<HTMLInputElement>(null);
  const grams = gramsFromDraft(item, draft);
  const { id, barcode } = item;

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const toggleFavorite = () =>
    favorite.run(
      () =>
        id !== null
          ? setProductFavorite({ id, isFavorite: !item.isFavorite })
          : favoriteOffProduct({ ...item, barcode: barcode ?? "" }),
      { onSuccess: onSaved },
    );

  return (
    <form
      aria-label={`Porcja: ${item.name}`}
      className="-m-1 min-h-0 space-y-3 overflow-y-auto overscroll-contain p-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (grams !== null) add(item, grams);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Esc wraca do listy; arkusz zamyka dopiero następny.
        event.stopPropagation();
        onCancel();
      }}
    >
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Wróć do listy" onClick={onCancel}>
          <ArrowLeft aria-hidden />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm leading-snug font-medium break-words">{item.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.brand && `${item.brand} · `}
            {formatNumber(item.kcalPer100g)} kcal na 100 g
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          disabled={favorite.pending}
          aria-pressed={item.isFavorite}
          aria-label="Ulubiony"
          onClick={toggleFavorite}
          className="text-muted-foreground"
        >
          <Star aria-hidden className={cn(item.isFavorite && "fill-carbs text-carbs")} />
        </Button>
        {id !== null && <ProductMenu product={{ ...item, id }} onEdit={onEdit} onDelete={onDelete} />}
      </div>
      <PortionField serving={item} draft={draft} onChange={setDraft} inputRef={inputRef} />
      <output aria-label="Wartości odżywcze porcji" className="block">
        <MacroLine macros={macrosForGrams(item, grams ?? 0)} grams={grams} decimals={1} className="text-sm" />
      </output>
      <Button type="submit" size="lg" className="w-full" disabled={pending || grams === null}>
        Dodaj: {mealLabel(target.mealType)}
      </Button>
    </form>
  );
}
