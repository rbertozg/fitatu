"use client";

import { useEffect, useState } from "react";
import type { DateString } from "@/lib/date";
import type { DiaryEntry } from "@/lib/nutrition-queries";

interface DayResult {
  key: string;
  entries: DiaryEntry[] | null;
  error: string | null;
}

/** Wpisy z wybranego dnia do podglądu kopiowania; `null` = jeszcze się wczytują. */
export function useDayEntries(date: DateString) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<DayResult | null>(null);
  const key = `${date}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const finish = (entries: DiaryEntry[] | null, error: string | null) => {
      if (!controller.signal.aborted) setResult({ key, entries, error });
    };
    async function load() {
      try {
        const response = await fetch(`/dieta/wpisy?date=${date}`, { signal: controller.signal });
        const body = (await response.json()) as { entries?: DiaryEntry[]; error?: string };
        if (response.ok && body.entries) finish(body.entries, null);
        else finish(null, body.error ?? "Nie udało się wczytać tego dnia.");
      } catch {
        finish(null, "Brak połączenia z aplikacją.");
      }
    }
    void load();
    return () => controller.abort();
  }, [date, key]);

  const current = result?.key === key ? result : null;
  return {
    entries: current?.entries ?? null,
    error: current?.error ?? null,
    retry: () => setAttempt((value) => value + 1),
  };
}
