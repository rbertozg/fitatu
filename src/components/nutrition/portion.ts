import { formatNumber, parseDecimal } from "@/lib/format";
import type { FoodItem } from "@/lib/nutrition-queries";
import { isValidGrams, toInputValue } from "./meals";

/** Miara domowa produktu; pola są ustawione razem albo oba puste. */
export type Serving = Pick<FoodItem, "servingName" | "servingGrams">;
export type PortionUnit = "gram" | "serving";

/** Porcja w trakcie wpisywania. Do bazy zawsze trafiają gramy. */
export interface PortionDraft {
  text: string;
  unit: PortionUnit;
}

/** Porcja „na jedno stuknięcie”: ostatnio użyta, potem jedna miara, potem 100 g. */
export const defaultGrams = (item: FoodItem) => item.lastGrams ?? item.servingGrams ?? 100;

/** Zaczyna od miary domowej tylko wtedy, gdy gramatura to jej pełne połówki. */
export function draftFromGrams({ servingGrams }: Serving, grams: number): PortionDraft {
  const halves = servingGrams === null ? 0 : (grams / servingGrams) * 2;
  return halves >= 1 && Math.abs(halves - Math.round(halves)) < 0.001
    ? { text: toInputValue(halves / 2), unit: "serving" }
    : { text: toInputValue(grams), unit: "gram" };
}

/** `null`, gdy wpisana ilość jest pusta, błędna albo poza zakresem. */
export function gramsFromDraft({ servingGrams }: Serving, draft: PortionDraft): number | null {
  const amount = parseDecimal(draft.text);
  if (amount === null) return null;
  const grams = draft.unit === "serving" && servingGrams !== null ? amount * servingGrams : amount;
  const rounded = Math.round(grams * 10) / 10;
  return isValidGrams(rounded) ? rounded : null;
}

/** Zmiana jednostki przelicza ilość, zamiast zmieniać porcję. */
export function convertDraft(serving: Serving, draft: PortionDraft, unit: PortionUnit): PortionDraft {
  const grams = gramsFromDraft(serving, draft);
  if (grams === null) return { ...draft, unit };
  return unit === "serving" && serving.servingGrams !== null
    ? { text: toInputValue(grams / serving.servingGrams, 2), unit }
    : { text: toInputValue(grams), unit };
}

export const formatGrams = (grams: number) => `${formatNumber(grams, 1)} g`;
