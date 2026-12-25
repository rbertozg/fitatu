import type { MealType } from "@/db/schema";
import { MEALS } from "./meals";
import { Segmented } from "./segmented";

const OPTIONS = MEALS.map(({ type, label }) => ({ value: type, label }));

export function MealPicker({
  label = "Posiłek", value, onChange,
}: {
  label?: string;
  value: MealType;
  onChange: (mealType: MealType) => void;
}) {
  return <Segmented label={label} options={OPTIONS} value={value} onChange={onChange} />;
}
