"use client";

import { useSyncExternalStore } from "react";

/** Musi odpowiadać progowi `lg` w Tailwindzie. */
const DESKTOP_QUERY = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** `null` na serwerze i w trakcie hydratacji, zanim znamy szerokość ekranu. */
export const useIsDesktop = () =>
  useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => null,
  );
