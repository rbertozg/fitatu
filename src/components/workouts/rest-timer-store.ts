import { useSyncExternalStore } from "react";
import { signalRestEnd, unlockAudio } from "./rest-signal";
import { useNow } from "./use-now";

export const REST_DURATIONS = [60, 90, 120, 180] as const;
const STORAGE_KEY = "pulse.rest-timer";
const MAX_REST_SEC = 3600;

interface RestTimerState {
  /** Ostatnio wybrana długość; obowiązuje ćwiczenia bez własnej przerwy. */
  durationSec: number;
  /** Moment końca (epoch ms), gdy przerwa trwa. */
  deadlineMs: number | null;
  /** Długość bieżącej przerwy, do paska postępu. */
  totalSec: number;
  finished: boolean;
}

const INITIAL: RestTimerState = { durationSec: 90, deadlineMs: null, totalSec: 90, finished: false };

// Stan poza komponentem: przerwa trwa dalej po przejściu na inną zakładkę aplikacji.
let state = INITIAL;
let restored = false;
let timeout: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const isRestLength = (value: unknown): value is number =>
  typeof value === "number" && value > 0 && value <= MAX_REST_SEC;

/** Czas końca zapisany lokalnie, więc przeładowanie strony nie przerywa odliczania. */
function restore() {
  if (restored) return;
  restored = true;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return;
    const { durationSec, deadlineMs, totalSec } = saved as Partial<RestTimerState>;
    if (!isRestLength(durationSec)) return;
    state = { ...INITIAL, durationSec, totalSec: durationSec };
    if (
      typeof deadlineMs === "number" &&
      deadlineMs > Date.now() &&
      deadlineMs <= Date.now() + MAX_REST_SEC * 1000 &&
      isRestLength(totalSec)
    ) {
      state = { ...state, deadlineMs, totalSec };
      schedule();
      // Po przeładowaniu dźwięk wymaga nowego gestu.
      window.addEventListener("pointerdown", unlockAudio, { once: true });
    }
  } catch {
    // Uszkodzony zapis lub zablokowana pamięć: licznik zaczyna od wartości domyślnych.
  }
}

function schedule() {
  clearTimeout(timeout);
  if (state.deadlineMs === null) return;
  // Jeden timeout do terminu zamiast odliczania, więc karta w tle się nie spóźnia.
  timeout = setTimeout(() => {
    update({ deadlineMs: null, finished: true });
    signalRestEnd();
  }, Math.max(0, state.deadlineMs - Date.now()));
}

function update(patch: Partial<RestTimerState>) {
  state = { ...state, ...patch };
  schedule();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bez zapisu licznik działa do przeładowania strony.
  }
  listeners.forEach((listener) => listener());
}

function begin(totalSec: number) {
  unlockAudio();
  update({ totalSec, deadlineMs: Date.now() + totalSec * 1000, finished: false });
}

export const restTimer = {
  /** Nowa pełna przerwa; `null` = ostatnio wybrana długość. */
  start(seconds: number | null = null) {
    begin(seconds ?? state.durationSec);
  },
  adjust(deltaSec: number) {
    if (state.deadlineMs === null) return;
    const deadlineMs = state.deadlineMs + deltaSec * 1000;
    if (deadlineMs <= Date.now()) {
      restTimer.skip();
      return;
    }
    const totalSec = Math.min(MAX_REST_SEC, Math.max(1, state.totalSec + deltaSec));
    update({ deadlineMs, totalSec });
  },
  skip() {
    update({ deadlineMs: null, finished: false });
  },
  /** Zapamiętuje długość, a trwającą przerwę zaczyna od nowa. */
  choose(durationSec: number) {
    update({ durationSec, finished: false });
    if (state.deadlineMs !== null) begin(durationSec);
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  restore();
  return state;
}

export function useRestTimer() {
  const { deadlineMs, durationSec, totalSec, finished } = useSyncExternalStore(
    subscribe,
    snapshot,
    () => INITIAL,
  );
  const now = useNow(deadlineMs !== null, 250);
  const remainingSec =
    deadlineMs === null ? 0 : Math.max(0, Math.round((deadlineMs - (now ?? 0)) / 1000));
  return {
    running: deadlineMs !== null && now !== null,
    finished,
    durationSec,
    remainingSec,
    percent: Math.min(100, (remainingSec / totalSec) * 100),
  };
}
