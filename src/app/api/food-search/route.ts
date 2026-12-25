import type { NextRequest } from "next/server";
import { z } from "zod";
import { databaseErrorKind } from "@/db/errors";
import {
  mergeWithLocalProducts,
  offProductSchema,
  searchLocalProducts,
  type OffProduct,
} from "@/lib/nutrition-queries";

const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const OFF_TIMEOUT_MS = 6_000;
const KJ_PER_KCAL = 4.184;

const paramsSchema = z.object({
  q: z
    .string({ error: "Podaj szukaną nazwę." })
    .trim()
    .min(2, "Wpisz co najmniej 2 znaki.")
    .max(80, "Zapytanie może mieć najwyżej 80 znaków."),
  source: z.enum(["local", "off"], { error: "Nieznane źródło wyszukiwania." }),
});

/** Open Food Facts zwraca liczby raz jako `number`, raz jako `string`. */
const looseNumber = z
  .preprocess(
    (value) =>
      typeof value === "string" && value.trim() !== "" ? Number(value.replace(",", ".")) : value,
    z.number(),
  )
  .optional()
  .catch(undefined);
const looseText = z.string().optional().catch(undefined);

const offResponseSchema = z.object({ products: z.array(z.unknown()) });
const offItemSchema = z.object({
  code: z.union([z.string(), z.number()]).transform(String),
  product_name: looseText,
  product_name_pl: looseText,
  brands: looseText,
  nutriments: z.object({
    "energy-kcal_100g": looseNumber,
    "energy-kj_100g": looseNumber,
    /** Pole ogólne jest zawsze w kJ. */
    energy_100g: looseNumber,
    proteins_100g: looseNumber,
    carbohydrates_100g: looseNumber,
    fat_100g: looseNumber,
  }),
});

const cleanText = (value: string | undefined, maxLength: number) =>
  (value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength).trim();
const round = (value: number | undefined) =>
  value === undefined ? undefined : Math.round(value * 100) / 100;

function parseOffItem(raw: unknown): OffProduct | null {
  const item = offItemSchema.safeParse(raw);
  if (!item.success) return null;
  const { code, product_name, product_name_pl, brands, nutriments } = item.data;
  const kj = nutriments["energy-kj_100g"] ?? nutriments.energy_100g;
  const kcal = nutriments["energy-kcal_100g"] ?? (kj === undefined ? undefined : kj / KJ_PER_KCAL);
  const product = offProductSchema.safeParse({
    name: cleanText(product_name_pl, 200) || cleanText(product_name, 200),
    brand: cleanText(brands?.split(",")[0], 120) || null,
    barcode: code,
    kcalPer100g: round(kcal),
    proteinPer100g: round(nutriments.proteins_100g),
    carbsPer100g: round(nutriments.carbohydrates_100g),
    fatPer100g: round(nutriments.fat_100g),
  });
  return product.success ? product.data : null;
}

async function searchOpenFoodFacts(query: string): Promise<OffProduct[]> {
  const url = new URL(OFF_SEARCH_URL);
  url.search = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "20",
    fields: "code,product_name,product_name_pl,brands,nutriments",
  }).toString();
  const response = await fetch(url, {
    headers: { "User-Agent": "Pulse/1.0 (local personal app)", Accept: "application/json" },
    signal: AbortSignal.timeout(OFF_TIMEOUT_MS),
    cache: "no-store",
    // Zapytanie nie może trafić na inny adres niż powyższy.
    redirect: "error",
  });
  if (!response.ok) throw new Error(`Open Food Facts: HTTP ${response.status}`);
  const { products } = offResponseSchema.parse(await response.json());
  const byBarcode = new Map<string, OffProduct>();
  for (const raw of products) {
    const product = parseOffItem(raw);
    if (product && !byBarcode.has(product.barcode)) byBarcode.set(product.barcode, product);
  }
  return [...byBarcode.values()];
}

const failure = (error: string, status: number) => Response.json({ error }, { status });

function databaseFailure(error: unknown) {
  if (databaseErrorKind(error)) return failure("Brak połączenia z lokalną bazą PostgreSQL.", 503);
  console.error("[pulse] Błąd wyszukiwania produktów:", error);
  return failure("Nie udało się przeszukać bazy produktów.", 500);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const params = paramsSchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    source: searchParams.get("source") ?? "local",
  });
  if (!params.success) {
    return failure(params.error.issues[0]?.message ?? "Nieprawidłowe zapytanie.", 400);
  }
  const { q, source } = params.data;

  if (source === "local") {
    try {
      return Response.json({ products: await searchLocalProducts(q) });
    } catch (error) {
      return databaseFailure(error);
    }
  }

  let found: OffProduct[];
  try {
    found = await searchOpenFoodFacts(q);
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return failure("Open Food Facts nie odpowiada. Spróbuj ponownie za chwilę.", 504);
    }
    return failure("Open Food Facts jest teraz niedostępne. Spróbuj ponownie za chwilę.", 502);
  }
  try {
    return Response.json({ products: await mergeWithLocalProducts(found) });
  } catch (error) {
    return databaseFailure(error);
  }
}
