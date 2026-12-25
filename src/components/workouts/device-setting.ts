import { useSyncExternalStore } from "react";

/** Przełącznik pamiętany na tym urządzeniu (nie w bazie: dotyczy ekranu i powiadomień telefonu). */
export function createDeviceSetting(key: string, fallback: boolean) {
  const listeners = new Set<() => void>();
  let value: boolean | undefined;

  function get(): boolean {
    if (value === undefined) {
      value = fallback;
      try {
        const stored = localStorage.getItem(key);
        if (stored !== null) value = stored === "1";
      } catch {
        // Zablokowana pamięć przeglądarki: ustawienie działa do zamknięcia karty.
      }
    }
    return value;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    get,
    set(next: boolean) {
      value = next;
      try {
        localStorage.setItem(key, next ? "1" : "0");
      } catch {
        // Jak wyżej.
      }
      listeners.forEach((listener) => listener());
    },
    useValue: () => useSyncExternalStore(subscribe, get, () => fallback),
  };
}
