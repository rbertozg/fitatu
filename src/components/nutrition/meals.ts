import type { MealType } from "@/db/schema";
import type { DateString } from "@/lib/date";
import type { Macros } from "@/lib/fitness";

export const MEALS: readonly { type: MealType; label: string }[] = [
  { type: "breakfast", label: "Śniadanie" },
  { type: "lunch", label: "Obiad" },
  { type: "dinner", label: "Kolacja" },
  { type: "snack", label: "Przekąski" },
];

export const mealLabel = (type: MealType) =>
  MEALS.find((meal) => meal.type === type)?.label ?? "";

export const isMealType = (value: string | null): value is MealType =>
  MEALS.some((meal) => meal.type === value);

/** Zakres dziennika: poza nim PostgreSQL i arytmetyka dat mogłyby zawieść. */
export const MIN_DATE: DateString = "2000-01-01";
export const MAX_DATE: DateString = "2100-12-31";

export const MAX_GRAMS = 5000;

/** Wartość liczbowa do pola tekstowego: `82,5`, bez separatora tysięcy. */
export const toInputValue = (value: number, decimals = 1) =>
  String(Number(value.toFixed(decimals))).replace(".", ",");

export const isValidGrams = (grams: number | null): grams is number =>
  grams !== null && grams > 0 && grams <= MAX_GRAMS;

/** 4 kcal na gram białka i węglowodanów, 9 kcal na gram tłuszczu. */
export const kcalFromMacros = ({ proteinG, carbsG, fatG }: Omit<Macros, "kcal">) =>
  proteinG * 4 + carbsG * 4 + fatG * 9;
