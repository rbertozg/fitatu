"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toDateString } from "@/lib/date";

const STALE_MS = 5 * 60_000;

/**
 * Rejestruje service workera i odświeża dane po powrocie do karty oraz po
 * północy. Bez tego zostawiona karta zapisywałaby wpisy pod wczorajszą datą.
 */
export function AppLifecycle() {
  const router = useRouter();
  const loadedAt = useRef({ time: 0, day: "" });

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((error: unknown) => {
        console.error("[pulse] Tryb offline niedostępny:", error);
      });
    }
  }, []);

  useEffect(() => {
    const mark = () => {
      loadedAt.current = { time: Date.now(), day: toDateString(new Date()) };
    };
    const refreshIfStale = () => {
      if (document.visibilityState !== "visible") return;
      const { time, day } = loadedAt.current;
      if (day === toDateString(new Date()) && Date.now() - time < STALE_MS) return;
      mark();
      router.refresh();
    };
    mark();
    // Interwał pilnuje tylko północy w karcie, która cały czas jest na wierzchu.
    const timer = setInterval(() => {
      if (loadedAt.current.day !== toDateString(new Date())) refreshIfStale();
    }, 30_000);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [router]);

  return null;
}
