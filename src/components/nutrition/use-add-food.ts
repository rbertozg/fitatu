"use client";

import { addFoodLog, addOffFoodLog, deleteFoodLogs } from "@/actions/nutrition";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import type { DateString } from "@/lib/date";
import { macrosForGrams } from "@/lib/fitness";
import type { DiaryEntry, FoodItem, ProductItem } from "@/lib/nutrition-queries";
import { formatGrams } from "./portion";

/** Gdzie trafiają dodawane produkty. */
export interface AddTarget {
  date: DateString;
  mealType: MealType;
  /** Pokazuje wpis w dzienniku od razu, zanim serwer potwierdzi zapis. */
  showEntry: (entry: DiaryEntry) => void;
}

const PENDING_ID = "pending-";
export const isPendingEntry = (entry: DiaryEntry) => entry.id.startsWith(PENDING_ID);

let pendingCount = 0;

function pendingEntry(item: FoodItem, mealType: MealType, grams: number): DiaryEntry {
  pendingCount += 1;
  return {
    id: PENDING_ID + pendingCount,
    mealType,
    productId: item.id,
    productNameSnapshot: item.brand ? `${item.name} (${item.brand})` : item.name,
    grams,
    servingName: item.servingName,
    servingGrams: item.servingGrams,
    ...macrosForGrams(item, grams),
  };
}

/** Dodaje produkt do dziennika i daje „Cofnij”; jedno źródło dla „+”, listy i formularza. */
export function useAddFood(target: AddTarget, onAdded: (product: ProductItem) => void) {
  const { pending, run } = useAction();

  function add(item: FoodItem, grams: number) {
    if (pending) return;
    const { id, barcode } = item;
    const { date, mealType, showEntry } = target;
    run(
      () => {
        showEntry(pendingEntry(item, mealType, grams));
        return id !== null
          ? addFoodLog({ productId: id, date, mealType, grams })
          : addOffFoodLog({ product: { ...item, barcode: barcode ?? "" }, date, mealType, grams });
      },
      {
        success: `Dodano: ${item.name}, ${formatGrams(grams)}`,
        undo: ({ ids }) => deleteFoodLogs({ ids }),
        onSuccess: ({ product }) => onAdded(product),
      },
    );
  }

  return { pending, add };
}
