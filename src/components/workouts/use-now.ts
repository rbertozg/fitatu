import { useCallback, useSyncExternalStore } from "react";

/** Bieżący czas skokami co `stepMs`; `null` na serwerze, przed montażem i gdy wyłączony. */
export function useNow(enabled: boolean, stepMs: number): number | null {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!enabled) return () => undefined;
      const interval = setInterval(notify, stepMs);
      return () => clearInterval(interval);
    },
    [enabled, stepMs],
  );
  return useSyncExternalStore(
    subscribe,
    () => (enabled ? Math.floor(Date.now() / stepMs) * stepMs : null),
    () => null,
  );
}
