import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { MacroBar } from "@/components/shared/macro-bar";
import { buttonVariants } from "@/components/ui/button";
import type { MealType } from "@/db/schema";
import type { DaySummary } from "@/lib/daily-summary";
import type { MealTotal } from "@/lib/dashboard-queries";
import { formatNumber, plural } from "@/lib/format";

const MEALS: readonly { type: MealType; label: string }[] = [
  { type: "breakfast", label: "Śniadanie" },
  { type: "lunch", label: "Obiad" },
  { type: "dinner", label: "Kolacja" },
  { type: "snack", label: "Przekąski" },
];

export function NutritionCard({ today, meals }: { today: DaySummary; meals: readonly MealTotal[] }) {
  const { goals } = today;
  return (
    <section
      aria-labelledby="nutrition-title"
      className="flex min-w-0 flex-col rounded-xl border bg-card p-4 lg:col-span-2 xl:col-span-1"
    >
      <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
        <h2 id="nutrition-title" className="font-semibold">Kalorie i makro</h2>
        <Link href="/dieta" className={buttonVariants({ variant: "ghost", size: "sm", className: "-mr-2" })}>
          Dziennik
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="grid gap-x-6 gap-y-3 lg:grid-cols-2 xl:grid-cols-1">
        <MacroBar kind="kcal" label="Kalorie" value={today.kcal} target={goals.dailyKcalTarget} unit="kcal" />
        <MacroBar kind="protein" label="Białko" value={today.proteinG} target={goals.proteinTargetG} />
        <MacroBar kind="carbs" label="Węglowodany" value={today.carbsG} target={goals.carbsTargetG} />
        <MacroBar kind="fat" label="Tłuszcz" value={today.fatG} target={goals.fatTargetG} />
      </div>
      <ul className="mt-4 divide-y border-t text-sm">
        {MEALS.map(({ type, label }) => {
          const meal = meals.find((item) => item.mealType === type);
          return (
            <li key={type}>
              <Link
                href={`/dieta?dodaj=1&posilek=${type}`}
                aria-label={`Dodaj do: ${label}`}
                className="flex min-h-11 items-center gap-3 rounded-md outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex-1">{label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {meal
                    ? `${meal.entries} ${plural(meal.entries, "wpis", "wpisy", "wpisów")}, ${formatNumber(meal.kcal)} kcal`
                    : "brak wpisów"}
                </span>
                <Plus className="mr-1 size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
