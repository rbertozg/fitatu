"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FoodItem, ProductItem } from "@/lib/nutrition-queries";

const DEBOUNCE_MS = 150;
export const MIN_QUERY_LENGTH = 2;

/** Zmiana w lokalnej bazie, którą trzeba nanieść na otwarte listy wyników. */
export type ProductChange =
  | { type: "saved"; product: ProductItem }
  | { type: "deleted"; id: string };

class SearchError extends Error {}

async function fetchFood<T extends FoodItem>(
  query: string,
  source: "local" | "off",
  signal: AbortSignal,
): Promise<T[]> {
  const params = new URLSearchParams({ q: query, source });
  const response = await fetch(`/api/food-search?${params}`, { signal });
  const body = (await response.json()) as { products?: T[]; error?: string };
  if (!response.ok || !body.products) {
    throw new SearchError(body.error ?? "Nie udało się wyszukać produktów.");
  }
  return body.products;
}

const messageOf = (error: unknown) =>
  error instanceof SearchError ? error.message : "Brak połączenia z aplikacją.";

interface LocalResult {
  query: string;
  products: ProductItem[];
  error: string | null;
}

/**
 * Wyszukiwanie w trakcie pisania; zmiana `version` odświeża wyniki. Przerwane
 * zapytanie nie zapisuje wyniku, więc starsza odpowiedź nie nadpisze nowszej.
 */
export function useLocalSearch(rawQuery: string, version = 0) {
  const query = rawQuery.trim();
  const active = query.length >= MIN_QUERY_LENGTH;
  const [result, setResult] = useState<LocalResult | null>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const products = await fetchFood<ProductItem>(query, "local", controller.signal);
        if (!controller.signal.aborted) setResult({ query, products, error: null });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ query, products: [], error: messageOf(error) });
        }
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, query, version]);

  return {
    active,
    loading: active && result?.query !== query,
    products: active && result ? result.products : [],
    error: active && result?.query === query ? result.error : null,
  };
}

interface OffResult {
  query: string;
  loading: boolean;
  products: FoodItem[];
  error: string | null;
}

/** Wyszukiwanie w Open Food Facts, tylko na wyraźne żądanie. */
export function useOffSearch() {
  const [result, setResult] = useState<OffResult | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const search = useCallback(async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (query.length < MIN_QUERY_LENGTH) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResult({ query, loading: true, products: [], error: null });
    try {
      const products = await fetchFood<FoodItem>(query, "off", controller.signal);
      if (!controller.signal.aborted) {
        setResult({ query, loading: false, products, error: null });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setResult({ query, loading: false, products: [], error: messageOf(error) });
      }
    }
  }, []);

  const applyChange = useCallback((change: ProductChange) => {
    setResult((current) => {
      if (!current) return current;
      const products =
        change.type === "deleted"
          ? current.products.filter((item) => item.id !== change.id)
          : current.products.map((item) =>
              isSameProduct(item, change.product) ? change.product : item,
            );
      return { ...current, products };
    });
  }, []);

  return { result, search, applyChange };
}

export function isSameProduct(item: FoodItem, product: ProductItem): boolean {
  return item.id === product.id || (item.barcode !== null && item.barcode === product.barcode);
}
