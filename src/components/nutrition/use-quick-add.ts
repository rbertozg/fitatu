"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { MealType } from "@/db/schema";
import { isMealType } from "./meals";
import { useIsDesktop } from "./use-is-desktop";
import { useShortcuts } from "./use-shortcuts";

const OPEN_PARAM = "dodaj";
const MEAL_PARAM = "posilek";

function urlWithoutQuickAdd(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete(OPEN_PARAM);
  url.searchParams.delete(MEAL_PARAM);
  return url.pathname + url.search;
}

/**
 * Otwieranie szybkiego dodawania. Na telefonie arkusz jest stanem adresu URL
 * (`?dodaj=1`), więc działa skrót z ekranu głównego i systemowe „wstecz”.
 * Na desktopie panel jest zawsze widoczny i wystarczy fokus w wyszukiwarce.
 */
export function useQuickAdd(defaultMeal: MealType) {
  const params = useSearchParams();
  const isDesktop = useIsDesktop();
  const requested = params.get(OPEN_PARAM) === "1";
  const requestedMeal = params.get(MEAL_PARAM);
  const [mealType, setMealType] = useState(
    isMealType(requestedMeal) ? requestedMeal : defaultMeal,
  );
  const [seenMeal, setSeenMeal] = useState(requestedMeal);
  const searchRef = useRef<HTMLInputElement>(null);
  const openedHere = useRef(false);

  if (seenMeal !== requestedMeal) {
    setSeenMeal(requestedMeal);
    if (isMealType(requestedMeal)) setMealType(requestedMeal);
  }

  useEffect(() => {
    if (!requested) {
      // Także po systemowym „wstecz”, które omija `close`.
      openedHere.current = false;
      return;
    }
    if (!isDesktop) return;
    openedHere.current = false;
    searchRef.current?.focus();
    window.history.replaceState(null, "", urlWithoutQuickAdd());
  }, [isDesktop, requested]);

  function open(type: MealType = mealType) {
    setMealType(type);
    if (isDesktop) {
      searchRef.current?.focus();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set(OPEN_PARAM, "1");
    openedHere.current = true;
    window.history.pushState(null, "", url.pathname + url.search);
  }

  function close() {
    if (openedHere.current) {
      openedHere.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", urlWithoutQuickAdd());
    }
  }

  useShortcuts({ "/": () => open() });

  return {
    isDesktop,
    sheetOpen: isDesktop === false && requested,
    mealType,
    setMealType,
    searchRef,
    open,
    close,
  };
}
