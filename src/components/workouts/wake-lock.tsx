"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Sun, SunDim } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createDeviceSetting } from "./device-setting";

const keepAwake = createDeviceSetting("pulse.keep-awake", true);
const subscribeNever = () => () => undefined;

/** Nie wygasza ekranu, dopóki trening jest otwarty; przeglądarki bez wsparcia nic nie pokazują. */
export function WakeLockToggle() {
  const supported = useSyncExternalStore(subscribeNever, () => "wakeLock" in navigator, () => false);
  const enabled = keepAwake.useValue();

  useEffect(() => {
    if (!supported || !enabled) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    async function acquire() {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) await lock.release();
        else sentinel = lock;
      } catch {
        // Np. oszczędzanie baterii: ekran gaśnie jak zwykle, spróbujemy po powrocie do karty.
      }
    }

    void acquire();
    // Przeglądarka zwalnia blokadę przy każdym ukryciu karty.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void sentinel?.release().catch(() => undefined);
    };
  }, [supported, enabled]);

  if (!supported) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={enabled}
      aria-label="Nie wygaszaj ekranu podczas treningu"
      className="font-normal text-muted-foreground"
      onClick={() => keepAwake.set(!enabled)}
    >
      {enabled ? <Sun aria-hidden /> : <SunDim aria-hidden />}
      {enabled ? "Ekran nie gaśnie" : "Ekran może gasnąć"}
    </Button>
  );
}
