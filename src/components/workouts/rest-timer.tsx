"use client";

import { Bell, BellOff, Play, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  disableRestNotifications,
  enableRestNotifications,
  useRestNotifications,
} from "./rest-signal";
import { REST_DURATIONS, restTimer, useRestTimer } from "./rest-timer-store";
import { formatClock } from "./workout-format";

/** Pełny licznik: na desktopie w bocznej kolumnie, na telefonie w oknie z paska treningu. */
export function RestTimerPanel() {
  const { running, finished, durationSec, remainingSec, percent } = useRestTimer();
  return (
    <div>
      <p
        role="timer"
        aria-label="Pozostały czas przerwy"
        className="text-center text-4xl font-semibold tabular-nums"
      >
        {formatClock(running ? remainingSec : durationSec)}
      </p>
      <p className="mt-1 text-center text-xs text-muted-foreground">
        {running ? "do końca przerwy" : finished ? "Koniec przerwy, czas na serię" : "domyślna przerwa po serii"}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-heat-3" style={{ width: `${running ? percent : 0}%` }} />
      </div>
      <div role="group" aria-label="Domyślna długość przerwy" className="mt-3 grid grid-cols-4 gap-1.5">
        {REST_DURATIONS.map((seconds) => (
          <Button
            key={seconds}
            variant={seconds === durationSec ? "secondary" : "ghost"}
            aria-pressed={seconds === durationSec}
            className="tabular-nums"
            onClick={() => restTimer.choose(seconds)}
          >
            {formatClock(seconds)}
          </Button>
        ))}
      </div>
      {running ? (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <RestControls />
        </div>
      ) : (
        <Button variant="outline" className="mt-2 w-full" onClick={() => restTimer.start()}>
          <Play aria-hidden />
          Zacznij przerwę
        </Button>
      )}
      <NotificationToggle />
    </div>
  );
}

export function RestControls() {
  return (
    <>
      <Button variant="outline" aria-label="Skróć przerwę o 15 sekund" onClick={() => restTimer.adjust(-15)}>
        −15 s
      </Button>
      <Button variant="outline" aria-label="Wydłuż przerwę o 15 sekund" onClick={() => restTimer.adjust(15)}>
        +15 s
      </Button>
      <Button variant="outline" onClick={() => restTimer.skip()}>
        <SkipForward aria-hidden className="max-[22rem]:hidden" />
        Pomiń
      </Button>
    </>
  );
}

function NotificationToggle() {
  const status = useRestNotifications();
  if (status === "unsupported") return null;
  if (status === "blocked") {
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        Powiadomienia są zablokowane w ustawieniach przeglądarki. Dźwięk i wibracja działają dalej.
      </p>
    );
  }
  const on = status === "on";
  return (
    <Button
      variant="ghost"
      className="mt-2 w-full font-normal text-muted-foreground"
      aria-pressed={on}
      onClick={() => (on ? disableRestNotifications() : void enableRestNotifications())}
    >
      {on ? <Bell aria-hidden /> : <BellOff aria-hidden />}
      {on ? "Powiadomienia włączone" : "Powiadom, gdy przerwa minie"}
    </Button>
  );
}
