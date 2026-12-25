"use client";

import { useEffect, useEffectEvent } from "react";

/** Tu klawisze mają własne znaczenie albo są zwykłym tekstem. */
const IGNORED_FOCUS =
  "input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog], [role=menu], [role=tablist]";

/** Skróty jednoklawiszowe strony; nie działają w polach, oknach i menu. */
export function useShortcuts(handlers: Record<string, () => void>) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const handler = handlers[event.key];
    if (!handler || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest(IGNORED_FOCUS)) return;
    event.preventDefault();
    handler();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
