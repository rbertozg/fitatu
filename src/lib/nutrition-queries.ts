import { and, asc, desc, eq, ilike, inArray, max, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  foodLogs,
  mealTemplateItems,
  mealTemplates,
  products,
  type FoodLog,
  type MealType,
  type Product,
} from "@/db/schema";
import { getCurrentUserId } from "./auth";
import type { DateString } from "./date";

export type ProductItem = Omit<Product, "userId" | "createdAt"> & {
  /** Gramatura z ostatniego wpisu w dzienniku. */
  lastGrams: number | null;
};
/** Produkt do wyboru; `id: null` oznacza wynik z Open Food Facts spoza lokalnej bazy. */
export type FoodItem = Omit<ProductItem, "id"> & { id: string | null };
/** Wpis z miarą domową produktu, o ile produkt nadal istnieje. */
export type DiaryEntry = Omit<FoodLog, "userId" | "createdAt" | "date"> &
  Pick<Product, "servingName" | "servingGrams">;

export interface TemplateItemView {
  id: string;
  grams: number;
  product: ProductItem;
}

export interface TemplateView {
  id: string;
  name: string;
  items: TemplateItemView[];
}

export interface DiaryData {
  entries: DiaryEntry[];
  favorites: ProductItem[];
  recent: Record<MealType, ProductItem[]>;
  ownProducts: ProductItem[];
  templates: TemplateView[];
}

/**
 * Nazwy tabel są wpisane wprost: w zapytaniach do jednej tabeli i w `returning`
 * Drizzle obcina prefiksy kolumn, a samo `id` wskazałoby na `food_logs`.
 */
const lastGrams = sql<number | null>`(
  select "last_log"."grams" from "food_logs" as "last_log"
  where "last_log"."product_id" = "products"."id" and "last_log"."grams" is not null
  order by "last_log"."created_at" desc limit 1
)`;

/** Kolumny produktu bezpieczne do wysłania do przeglądarki. */
export const productColumns = {
  id: products.id,
  name: products.name,
  brand: products.brand,
  barcode: products.barcode,
  kcalPer100g: products.kcalPer100g,
  proteinPer100g: products.proteinPer100g,
  carbsPer100g: products.carbsPer100g,
  fatPer100g: products.fatPer100g,
  servingName: products.servingName,
  servingGrams: products.servingGrams,
  isFavorite: products.isFavorite,
  source: products.source,
  lastGrams,
};

const per100 = (label: string, maximum: number, unit: string) =>
  z
    .number({ error: `Podaj wartość pola „${label}”.` })
    .min(0, `Pole „${label}” nie może być ujemne.`)
    .max(maximum, `Pole „${label}” może mieć najwyżej ${maximum} ${unit} na 100 g.`);

export const per100Fields = {
  kcalPer100g: per100("Kalorie", 900, "kcal"),
  proteinPer100g: per100("Białko", 100, "g"),
  carbsPer100g: per100("Węglowodany", 100, "g"),
  fatPer100g: per100("Tłuszcz", 100, "g"),
};

interface MacroSplit {
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

/** Margines 5 g, bo etykiety (i Open Food Facts) podają wartości zaokrąglone. */
export const hasPlausibleMacros = (value: MacroSplit) =>
  value.proteinPer100g + value.carbsPer100g + value.fatPer100g <= 105;

export const offProductSchema = z
  .object({
    name: z.string().trim().min(1, "Produkt nie ma nazwy.").max(200),
    brand: z.string().trim().min(1).max(120).nullable(),
    barcode: z.string().regex(/^\d{4,24}$/, "Nieprawidłowy kod kreskowy."),
    ...per100Fields,
  })
  .refine(hasPlausibleMacros, "Produkt ma nieprawidłowe wartości odżywcze.");

export type OffProduct = z.infer<typeof offProductSchema>;

export const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/** Każde słowo musi wystąpić w nazwie lub marce; ulubione i trafienia od początku nazwy są pierwsze. */
export async function searchLocalProducts(query: string): Promise<ProductItem[]> {
  const userId = await getCurrentUserId();
  const words = query.split(/\s+/).filter(Boolean);
  return db
    .select(productColumns)
    .from(products)
    .where(
      and(
        eq(products.userId, userId),
        ...words.map((word) => {
          const pattern = `%${escapeLike(word)}%`;
          return or(ilike(products.name, pattern), ilike(products.brand, pattern));
        }),
      ),
    )
    .orderBy(
      desc(products.isFavorite),
      desc(sql`${products.name} ilike ${`${escapeLike(query)}%`}`),
      asc(products.name),
      asc(products.id),
    )
    .limit(30);
}

/** Podmienia wyniki Open Food Facts na produkty zapisane już lokalnie (ten sam kod). */
export async function mergeWithLocalProducts(found: readonly OffProduct[]): Promise<FoodItem[]> {
  if (found.length === 0) return [];
  const userId = await getCurrentUserId();
  const saved = await db
    .select(productColumns)
    .from(products)
    .where(
      and(
        eq(products.userId, userId),
        inArray(
          products.barcode,
          found.map((product) => product.barcode),
        ),
      ),
    );
  const byBarcode = new Map(saved.map((product) => [product.barcode, product]));
  return found.map(
    (product) =>
      byBarcode.get(product.barcode) ?? {
        ...product,
        id: null,
        servingName: null,
        servingGrams: null,
        isFavorite: false,
        source: "openfoodfacts",
        lastGrams: null,
      },
  );
}

async function getTemplates(userId: string): Promise<TemplateView[]> {
  const rows = await db
    .select({
      templateId: mealTemplates.id,
      templateName: mealTemplates.name,
      itemId: mealTemplateItems.id,
      grams: mealTemplateItems.grams,
      product: productColumns,
    })
    .from(mealTemplates)
    .leftJoin(mealTemplateItems, eq(mealTemplateItems.templateId, mealTemplates.id))
    .leftJoin(products, eq(products.id, mealTemplateItems.productId))
    .where(eq(mealTemplates.userId, userId))
    .orderBy(
      asc(mealTemplates.name),
      asc(mealTemplates.id),
      asc(mealTemplateItems.orderIndex),
      asc(mealTemplateItems.id),
    );

  const templates = new Map<string, TemplateView>();
  for (const { templateId, templateName, itemId, grams, product } of rows) {
    const template = templates.get(templateId) ?? { id: templateId, name: templateName, items: [] };
    if (itemId !== null && grams !== null && product !== null) {
      template.items.push({ id: itemId, grams, product });
    }
    templates.set(templateId, template);
  }
  return [...templates.values()];
}

const RECENT_LIMIT = 12;

/** Najpierw ostatnie produkty z danego posiłku, potem z pozostałych. `rows`: od najnowszych. */
export function recentByMeal(
  rows: readonly { mealType: MealType; product: ProductItem }[],
): Record<MealType, ProductItem[]> {
  const recentFor = (mealType: MealType) => {
    const sameMeal = rows.filter((row) => row.mealType === mealType);
    const otherMeals = rows.filter((row) => row.mealType !== mealType);
    const byId = new Map(
      [...sameMeal, ...otherMeals].map(({ product }) => [product.id, product]),
    );
    return [...byId.values()].slice(0, RECENT_LIMIT);
  };
  return {
    breakfast: recentFor("breakfast"),
    lunch: recentFor("lunch"),
    dinner: recentFor("dinner"),
    snack: recentFor("snack"),
  };
}

export async function getDiaryEntries(date: DateString): Promise<DiaryEntry[]> {
  const userId = await getCurrentUserId();
  return db
    .select({
      id: foodLogs.id,
      mealType: foodLogs.mealType,
      productId: foodLogs.productId,
      productNameSnapshot: foodLogs.productNameSnapshot,
      grams: foodLogs.grams,
      kcal: foodLogs.kcal,
      proteinG: foodLogs.proteinG,
      carbsG: foodLogs.carbsG,
      fatG: foodLogs.fatG,
      servingName: products.servingName,
      servingGrams: products.servingGrams,
    })
    .from(foodLogs)
    .leftJoin(products, eq(products.id, foodLogs.productId))
    .where(and(eq(foodLogs.userId, userId), eq(foodLogs.date, date)))
    .orderBy(asc(foodLogs.createdAt), asc(foodLogs.id));
}

export async function getDiaryData(date: DateString): Promise<DiaryData> {
  const userId = await getCurrentUserId();
  const [entries, favorites, recentRows, ownProducts, templates] = await Promise.all([
    getDiaryEntries(date),
    db
      .select(productColumns)
      .from(products)
      .where(and(eq(products.userId, userId), eq(products.isFavorite, true)))
      .orderBy(asc(products.name), asc(products.id)),
    // Grupowanie po kluczu głównym pozwala PostgreSQL zwrócić pozostałe kolumny produktu.
    db
      .select({ mealType: foodLogs.mealType, product: productColumns })
      .from(foodLogs)
      .innerJoin(products, eq(products.id, foodLogs.productId))
      .where(and(eq(foodLogs.userId, userId), eq(products.userId, userId)))
      .groupBy(products.id, foodLogs.mealType)
      .orderBy(desc(max(foodLogs.createdAt)), asc(products.id))
      .limit(100),
    db
      .select(productColumns)
      .from(products)
      .where(and(eq(products.userId, userId), eq(products.source, "manual")))
      .orderBy(asc(products.name), asc(products.id)),
    getTemplates(userId),
  ]);
  return { entries, favorites, recent: recentByMeal(recentRows), ownProducts, templates };
}
