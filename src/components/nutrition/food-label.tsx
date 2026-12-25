import { Star } from "lucide-react";
import { macrosForGrams } from "@/lib/fitness";
import type { FoodItem } from "@/lib/nutrition-queries";
import { MacroLine } from "./macro-line";

/** Nazwa produktu i wartości porcji, którą doda przycisk „+” w tym samym wierszu. */
export function FoodLabel({ item, grams }: { item: FoodItem; grams: number }) {
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="flex items-center gap-1 text-sm">
        <span className="truncate" title={item.name}>
          {item.name}
          {item.brand && <span className="text-muted-foreground"> · {item.brand}</span>}
        </span>
        {item.isFavorite && (
          <Star role="img" aria-label="Ulubiony" className="size-3 shrink-0 fill-carbs text-carbs" />
        )}
      </span>
      <MacroLine macros={macrosForGrams(item, grams)} />
    </span>
  );
}
