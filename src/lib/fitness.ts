export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface Per100g {
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function macrosForGrams(product: Per100g, grams: number): Macros {
  const ratio = grams / 100;
  return {
    kcal: round1(product.kcalPer100g * ratio),
    proteinG: round1(product.proteinPer100g * ratio),
    carbsG: round1(product.carbsPer100g * ratio),
    fatG: round1(product.fatPer100g * ratio),
  };
}

export function sumMacros(rows: readonly Macros[]): Macros {
  return rows.reduce<Macros>(
    (sum, row) => ({
      kcal: sum.kcal + row.kcal,
      proteinG: sum.proteinG + row.proteinG,
      carbsG: sum.carbsG + row.carbsG,
      fatG: sum.fatG + row.fatG,
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

/** Szacowany ciężar maksymalny (Epley). Dla jednego powtórzenia równy ciężarowi. */
export function epley1Rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}
