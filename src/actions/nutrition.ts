"use server";

import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import {
  foodLogs,
  mealTemplateItems,
  mealTemplates,
  products,
  type FoodLog,
  type MealType,
} from "@/db/schema";
import { runAction, UserError } from "@/lib/action-result";
import { getCurrentUserId } from "@/lib/auth";
import type { DateString } from "@/lib/date";
import type { Macros, Per100g } from "@/lib/fitness";
import {
  hasPlausibleMacros,
  offProductSchema,
  per100Fields,
  productColumns,
  type OffProduct,
  type ProductItem,
} from "@/lib/nutrition-queries";
import { dateSchema, gramsSchema, idSchema, mealTypeSchema } from "@/lib/validation";

const targetFields = { date: dateSchema, mealType: mealTypeSchema };
const logFields = { ...targetFields, grams: gramsSchema };

const macroSchema = (label: string) =>
  z
    .number({ error: `Podaj liczbę w polu „${label}” albo zostaw je puste.` })
    .min(0, `Pole „${label}” nie może być ujemne.`)
    .max(1000, `Pole „${label}” może mieć najwyżej 1000 g.`);

const quickEntrySchema = z
  .object({
    mealType: mealTypeSchema,
    name: z
      .string()
      .trim()
      .max(120, "Nazwa może mieć najwyżej 120 znaków.")
      .transform((value) => value || "Szybki wpis"),
    kcal: z
      .number({ error: "Podaj kalorie jako liczbę." })
      .min(0, "Kalorie nie mogą być ujemne.")
      .max(10_000, "Wpis może mieć najwyżej 10 000 kcal."),
    proteinG: macroSchema("Białko"),
    carbsG: macroSchema("Węglowodany"),
    fatG: macroSchema("Tłuszcz"),
  })
  .refine(
    ({ kcal, proteinG, carbsG, fatG }) => kcal + proteinG + carbsG + fatG > 0,
    "Podaj kalorie albo makro większe od zera.",
  );

type QuickEntryInput = z.input<typeof quickEntrySchema>;

const logIdsSchema = z.object({ ids: z.array(idSchema).min(1).max(500) });

const storedValue = z.number().min(0).max(100_000);
/** Wiersz usunięty z dziennika, który „Cofnij” wstawia z powrotem. */
const removedLogSchema = z.object({
  id: idSchema,
  ...targetFields,
  productId: idSchema.nullable(),
  productNameSnapshot: z.string().min(1).max(400),
  grams: gramsSchema.nullable(),
  kcal: storedValue,
  proteinG: storedValue,
  carbsG: storedValue,
  fatG: storedValue,
  createdAt: z.date(),
});

const productInputSchema = z
  .object({
    id: idSchema.optional(),
    name: z.string().trim().min(1, "Podaj nazwę produktu.").max(200, "Nazwa jest za długa."),
    brand: z
      .string()
      .trim()
      .max(120, "Marka jest za długa.")
      .transform((value) => value || null),
    ...per100Fields,
    servingName: z
      .string()
      .trim()
      .max(30, "Nazwa miary może mieć najwyżej 30 znaków.")
      .transform((value) => value || null),
    servingGrams: z
      .number({ error: "Podaj masę miary domowej w gramach." })
      .positive("Masa miary domowej musi być większa od zera.")
      .max(5000, "Miara domowa może mieć najwyżej 5000 g.")
      .nullable(),
  })
  .refine(hasPlausibleMacros, "Suma białka, węglowodanów i tłuszczu przekracza 100 g.")
  .refine(
    ({ servingName, servingGrams }) => (servingName === null) === (servingGrams === null),
    "Miara domowa wymaga nazwy i masy. Uzupełnij oba pola albo oba wyczyść.",
  );

const templateNameSchema = z
  .string()
  .trim()
  .min(1, "Podaj nazwę posiłku.")
  .max(80, "Nazwa może mieć najwyżej 80 znaków.");

const templateInputSchema = z.object({
  id: idSchema.optional(),
  name: templateNameSchema,
  items: z
    .array(z.object({ productId: idSchema, grams: gramsSchema }))
    .min(1, "Dodaj co najmniej jeden produkt.")
    .max(50, "Posiłek może mieć najwyżej 50 produktów."),
});

const portionsSchema = z
  .number({ error: "Podaj liczbę porcji." })
  .positive("Liczba porcji musi być większa od zera.")
  .max(20, "Możesz dodać najwyżej 20 porcji.");

/** Bez zaokrągleń: późniejsza zmiana gramatury skaluje właśnie te wartości. */
function exactMacros(product: Per100g, grams: number): Macros {
  return {
    kcal: (product.kcalPer100g * grams) / 100,
    proteinG: (product.proteinPer100g * grams) / 100,
    carbsG: (product.carbsPer100g * grams) / 100,
    fatG: (product.fatPer100g * grams) / 100,
  };
}

interface NewLog extends Macros {
  mealType: MealType;
  productId: string | null;
  productNameSnapshot: string;
  grams: number | null;
}

function logFromProduct(product: ProductItem, mealType: MealType, grams: number): NewLog {
  const name = product.brand ? `${product.name} (${product.brand})` : product.name;
  return {
    mealType,
    productId: product.id,
    productNameSnapshot: name,
    grams,
    ...exactMacros(product, grams),
  };
}

/**
 * Zwraca identyfikatory do „Cofnij”. Kolejne milisekundy zachowują kolejność
 * wpisów dodanych jednym zapytaniem.
 */
async function insertLogs(
  tx: Transaction | typeof db,
  userId: string,
  date: DateString,
  logs: readonly NewLog[],
): Promise<string[]> {
  const now = Date.now();
  const rows = await tx
    .insert(foodLogs)
    .values(logs.map((log, index) => ({ ...log, userId, date, createdAt: new Date(now + index) })))
    .returning({ id: foodLogs.id });
  return rows.map((row) => row.id);
}

async function upsertOffProduct(
  tx: Transaction,
  userId: string,
  product: OffProduct,
  markFavorite: boolean,
): Promise<ProductItem> {
  const { barcode, ...values } = product;
  const favorite = markFavorite ? { isFavorite: true } : {};
  const [saved] = await tx
    .insert(products)
    .values({ ...values, ...favorite, barcode, userId, source: "openfoodfacts" })
    .onConflictDoUpdate({
      target: [products.userId, products.barcode],
      set: { ...values, ...favorite },
      // Produkt poprawiony ręcznie ma pierwszeństwo przed danymi z Open Food Facts.
      setWhere: eq(products.source, "openfoodfacts"),
    })
    .returning(productColumns);
  if (saved) return saved;

  const owned = and(eq(products.userId, userId), eq(products.barcode, barcode));
  const [existing] = markFavorite
    ? await tx.update(products).set(favorite).where(owned).returning(productColumns)
    : await tx.select(productColumns).from(products).where(owned);
  if (!existing) throw new UserError("Nie udało się zapisać produktu. Spróbuj ponownie.");
  return existing;
}

export async function addFoodLog(input: {
  productId: string;
  date: DateString;
  mealType: MealType;
  grams: number;
}) {
  return runAction(async () => {
    const { productId, date, mealType, grams } = z
      .object({ productId: idSchema, ...logFields })
      .parse(input);
    const userId = await getCurrentUserId();
    const [product] = await db
      .select(productColumns)
      .from(products)
      .where(and(eq(products.id, productId), eq(products.userId, userId)));
    if (!product) throw new UserError("Tego produktu nie ma już w bazie.");
    const ids = await insertLogs(db, userId, date, [logFromProduct(product, mealType, grams)]);
    return { ids, product: { ...product, lastGrams: grams } };
  });
}

/** Zapisuje produkt z Open Food Facts w lokalnej bazie i od razu dodaje go do dziennika. */
export async function addOffFoodLog(input: {
  product: OffProduct;
  date: DateString;
  mealType: MealType;
  grams: number;
}) {
  return runAction(async () => {
    const { product, date, mealType, grams } = z
      .object({ product: offProductSchema, ...logFields })
      .parse(input);
    const userId = await getCurrentUserId();
    return db.transaction(async (tx) => {
      const saved = await upsertOffProduct(tx, userId, product, false);
      const ids = await insertLogs(tx, userId, date, [logFromProduct(saved, mealType, grams)]);
      return { ids, product: { ...saved, lastGrams: grams } };
    });
  });
}

/** Same kalorie i makro, bez produktu i gramatury. */
export async function addQuickEntry(input: QuickEntryInput & { date: DateString }) {
  return runAction(async () => {
    const { date } = z.object({ date: dateSchema }).parse(input);
    const { name, ...values } = quickEntrySchema.parse(input);
    const userId = await getCurrentUserId();
    const ids = await insertLogs(db, userId, date, [
      { ...values, productId: null, productNameSnapshot: name, grams: null },
    ]);
    return { ids };
  });
}

export async function favoriteOffProduct(input: OffProduct) {
  return runAction(async () => {
    const product = offProductSchema.parse(input);
    const userId = await getCurrentUserId();
    return db.transaction((tx) => upsertOffProduct(tx, userId, product, true));
  });
}

/** Skaluje zapisane wartości, więc działa także po usunięciu produktu. */
export async function updateFoodLog(input: { id: string; mealType: MealType; grams: number }) {
  return runAction(async () => {
    const { id, mealType, grams } = z
      .object({ id: idSchema, mealType: mealTypeSchema, grams: gramsSchema })
      .parse(input);
    const userId = await getCurrentUserId();
    const updated = await db
      .update(foodLogs)
      .set({
        mealType,
        grams,
        kcal: sql`${foodLogs.kcal} * ${grams}::float8 / ${foodLogs.grams}`,
        proteinG: sql`${foodLogs.proteinG} * ${grams}::float8 / ${foodLogs.grams}`,
        carbsG: sql`${foodLogs.carbsG} * ${grams}::float8 / ${foodLogs.grams}`,
        fatG: sql`${foodLogs.fatG} * ${grams}::float8 / ${foodLogs.grams}`,
      })
      .where(and(eq(foodLogs.id, id), eq(foodLogs.userId, userId), isNotNull(foodLogs.grams)))
      .returning({ id: foodLogs.id });
    if (updated.length === 0) throw new UserError("Tego wpisu już nie ma w dzienniku.");
    return null;
  });
}

export async function updateQuickEntry(input: QuickEntryInput & { id: string }) {
  return runAction(async () => {
    const { id } = z.object({ id: idSchema }).parse(input);
    const { name, ...values } = quickEntrySchema.parse(input);
    const userId = await getCurrentUserId();
    const updated = await db
      .update(foodLogs)
      .set({ ...values, productNameSnapshot: name })
      .where(and(eq(foodLogs.id, id), eq(foodLogs.userId, userId), isNull(foodLogs.grams)))
      .returning({ id: foodLogs.id });
    if (updated.length === 0) throw new UserError("Tego wpisu już nie ma w dzienniku.");
    return null;
  });
}

/** Zwraca usunięte wiersze, żeby „Cofnij” mogło je przywrócić bez zmian. */
export async function deleteFoodLogs(input: { ids: string[] }) {
  return runAction(async () => {
    const { ids } = logIdsSchema.parse(input);
    const userId = await getCurrentUserId();
    const removed = await db
      .delete(foodLogs)
      .where(and(inArray(foodLogs.id, ids), eq(foodLogs.userId, userId)))
      .returning({
        id: foodLogs.id,
        date: foodLogs.date,
        mealType: foodLogs.mealType,
        productId: foodLogs.productId,
        productNameSnapshot: foodLogs.productNameSnapshot,
        grams: foodLogs.grams,
        kcal: foodLogs.kcal,
        proteinG: foodLogs.proteinG,
        carbsG: foodLogs.carbsG,
        fatG: foodLogs.fatG,
        createdAt: foodLogs.createdAt,
      });
    if (removed.length === 0) throw new UserError("Tego wpisu już nie ma w dzienniku.");
    return removed;
  });
}

export async function restoreFoodLogs(input: { logs: Omit<FoodLog, "userId">[] }) {
  return runAction(async () => {
    const { logs } = z.object({ logs: z.array(removedLogSchema).min(1).max(500) }).parse(input);
    const userId = await getCurrentUserId();
    const productIds = logs.flatMap(({ productId }) => productId ?? []);
    await db.transaction(async (tx) => {
      // Produkt mógł zniknąć między usunięciem a „Cofnij”; wpis wraca wtedy bez powiązania.
      const owned = await tx
        .select({ id: products.id })
        .from(products)
        .where(and(eq(products.userId, userId), inArray(products.id, productIds)));
      const known = new Set(owned.map((product) => product.id));
      await tx
        .insert(foodLogs)
        .values(
          logs.map((log) => ({
            ...log,
            userId,
            productId: log.productId !== null && known.has(log.productId) ? log.productId : null,
          })),
        )
        .onConflictDoNothing();
    });
    return null;
  });
}

/** Dopisuje wpisy z innego dnia; bez `meals` kopiuje cały dzień z podziałem na posiłki. */
export async function copyFoodLogs(input: {
  fromDate: DateString;
  toDate: DateString;
  meals?: { from: MealType; to: MealType };
}) {
  return runAction(async () => {
    const { fromDate, toDate, meals } = z
      .object({
        fromDate: dateSchema,
        toDate: dateSchema,
        meals: z.object({ from: mealTypeSchema, to: mealTypeSchema }).optional(),
      })
      .parse(input);
    const userId = await getCurrentUserId();
    const source = await db
      .select({
        mealType: foodLogs.mealType,
        productId: foodLogs.productId,
        productNameSnapshot: foodLogs.productNameSnapshot,
        grams: foodLogs.grams,
        kcal: foodLogs.kcal,
        proteinG: foodLogs.proteinG,
        carbsG: foodLogs.carbsG,
        fatG: foodLogs.fatG,
      })
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, userId),
          eq(foodLogs.date, fromDate),
          meals ? eq(foodLogs.mealType, meals.from) : undefined,
        ),
      )
      .orderBy(asc(foodLogs.createdAt), asc(foodLogs.id));
    if (source.length === 0) {
      throw new UserError("Nie ma czego skopiować. Wybierz inny dzień lub posiłek.");
    }
    const logs = meals ? source.map((log) => ({ ...log, mealType: meals.to })) : source;
    return { ids: await insertLogs(db, userId, toDate, logs) };
  });
}

export async function saveProduct(input: z.input<typeof productInputSchema>) {
  return runAction(async () => {
    const { id, ...values } = productInputSchema.parse(input);
    const userId = await getCurrentUserId();
    const [saved] = id
      ? await db
          .update(products)
          .set({ ...values, source: "manual" })
          .where(and(eq(products.id, id), eq(products.userId, userId)))
          .returning(productColumns)
      : await db
          .insert(products)
          .values({ ...values, userId, source: "manual" })
          .returning(productColumns);
    if (!saved) throw new UserError("Tego produktu nie ma już w bazie.");
    return saved;
  });
}

export async function deleteProduct(input: { id: string }) {
  return runAction(async () => {
    const { id } = z.object({ id: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    await db.delete(products).where(and(eq(products.id, id), eq(products.userId, userId)));
    return null;
  });
}

export async function setProductFavorite(input: { id: string; isFavorite: boolean }) {
  return runAction(async () => {
    const { id, isFavorite } = z.object({ id: idSchema, isFavorite: z.boolean() }).parse(input);
    const userId = await getCurrentUserId();
    const [saved] = await db
      .update(products)
      .set({ isFavorite })
      .where(and(eq(products.id, id), eq(products.userId, userId)))
      .returning(productColumns);
    if (!saved) throw new UserError("Tego produktu nie ma już w bazie.");
    return saved;
  });
}

async function insertTemplate(
  tx: Transaction,
  userId: string,
  name: string,
  items: readonly { productId: string; grams: number }[],
) {
  const [template] = await tx
    .insert(mealTemplates)
    .values({ userId, name })
    .returning({ id: mealTemplates.id });
  await insertTemplateItems(tx, template.id, items);
}

async function insertTemplateItems(
  tx: Transaction,
  templateId: string,
  items: readonly { productId: string; grams: number }[],
) {
  await tx
    .insert(mealTemplateItems)
    .values(items.map((item, orderIndex) => ({ ...item, templateId, orderIndex })));
}

export async function saveMealTemplate(input: {
  id?: string;
  name: string;
  items: { productId: string; grams: number }[];
}) {
  return runAction(async () => {
    const { id, name, items } = templateInputSchema.parse(input);
    const userId = await getCurrentUserId();
    const productIds = [...new Set(items.map((item) => item.productId))];
    await db.transaction(async (tx) => {
      const owned = await tx
        .select({ id: products.id })
        .from(products)
        .where(and(eq(products.userId, userId), inArray(products.id, productIds)));
      if (owned.length !== productIds.length) {
        throw new UserError("Któregoś z produktów nie ma już w bazie.");
      }
      if (!id) {
        await insertTemplate(tx, userId, name, items);
        return;
      }
      const updated = await tx
        .update(mealTemplates)
        .set({ name })
        .where(and(eq(mealTemplates.id, id), eq(mealTemplates.userId, userId)))
        .returning({ id: mealTemplates.id });
      if (updated.length === 0) throw new UserError("Tego posiłku już nie ma.");
      await tx.delete(mealTemplateItems).where(eq(mealTemplateItems.templateId, id));
      await insertTemplateItems(tx, id, items);
    });
    return null;
  });
}

/** Zapisuje sekcję dziennika jako posiłek; pomija szybkie wpisy i usunięte produkty. */
export async function saveSectionAsTemplate(input: {
  date: DateString;
  mealType: MealType;
  name: string;
}) {
  return runAction(async () => {
    const { date, mealType, name } = z
      .object({ ...targetFields, name: templateNameSchema })
      .parse(input);
    const userId = await getCurrentUserId();
    const entries = await db
      .select({ productId: foodLogs.productId, grams: foodLogs.grams })
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, userId),
          eq(foodLogs.date, date),
          eq(foodLogs.mealType, mealType),
        ),
      )
      .orderBy(asc(foodLogs.createdAt), asc(foodLogs.id));
    const items = entries.flatMap(({ productId, grams }) =>
      productId === null || grams === null ? [] : [{ productId, grams }],
    );
    if (items.length === 0) {
      throw new UserError("Brak produktów do zapisania w tym posiłku.");
    }
    await db.transaction((tx) => insertTemplate(tx, userId, name, items));
    return { skipped: entries.length - items.length };
  });
}

export async function deleteMealTemplate(input: { id: string }) {
  return runAction(async () => {
    const { id } = z.object({ id: idSchema }).parse(input);
    const userId = await getCurrentUserId();
    await db
      .delete(mealTemplates)
      .where(and(eq(mealTemplates.id, id), eq(mealTemplates.userId, userId)));
    return null;
  });
}

export async function addMealTemplateToDiary(input: {
  id: string;
  date: DateString;
  mealType: MealType;
  portions: number;
}) {
  return runAction(async () => {
    const { id, date, mealType, portions } = z
      .object({ id: idSchema, ...targetFields, portions: portionsSchema })
      .parse(input);
    const userId = await getCurrentUserId();
    const items = await db
      .select({ grams: mealTemplateItems.grams, product: productColumns })
      .from(mealTemplateItems)
      .innerJoin(mealTemplates, eq(mealTemplates.id, mealTemplateItems.templateId))
      .innerJoin(products, eq(products.id, mealTemplateItems.productId))
      .where(
        and(
          eq(mealTemplates.id, id),
          eq(mealTemplates.userId, userId),
          eq(products.userId, userId),
        ),
      )
      .orderBy(asc(mealTemplateItems.orderIndex), asc(mealTemplateItems.id));
    if (items.length === 0) throw new UserError("Ten posiłek nie ma żadnych produktów.");
    const logs = items.map(({ grams, product }) => {
      const scaled = Math.max(0.1, Math.round(grams * portions * 10) / 10);
      if (!gramsSchema.safeParse(scaled).success) {
        throw new UserError(`Za duża porcja: ${product.name} przekracza 5000 g.`);
      }
      return logFromProduct(product, mealType, scaled);
    });
    return { ids: await insertLogs(db, userId, date, logs) };
  });
}
