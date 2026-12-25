import { useSyncExternalStore } from "react";
import { createDeviceSetting } from "./device-setting";

let audio: AudioContext | null = null;

/** Wołane z gestu użytkownika; inaczej przeglądarka blokuje dźwięk. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
  } catch {
    audio = null;
  }
}

function beep() {
  if (!audio) return;
  for (let index = 0; index < 3; index++) {
    const startAt = audio.currentTime + index * 0.3;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.3, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.2);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.22);
  }
}

const notifications = createDeviceSetting("pulse.rest-notifications", false);
const permissionListeners = new Set<() => void>();

function permission(): NotificationPermission | "unsupported" {
  return "Notification" in window ? Notification.permission : "unsupported";
}

/** Stan powiadomień o końcu przerwy: `ask` = można włączyć, `blocked` = odmowa w przeglądarce. */
export function useRestNotifications(): "unsupported" | "blocked" | "ask" | "on" {
  const enabled = notifications.useValue();
  const granted = useSyncExternalStore(
    (listener) => {
      permissionListeners.add(listener);
      return () => {
        permissionListeners.delete(listener);
      };
    },
    permission,
    () => "unsupported" as const,
  );
  if (granted === "unsupported") return "unsupported";
  if (granted === "denied") return "blocked";
  return granted === "granted" && enabled ? "on" : "ask";
}

/** Tylko z kliknięcia: przeglądarka pokaże wtedy pytanie o zgodę. */
export async function enableRestNotifications() {
  const result = await Notification.requestPermission();
  notifications.set(result === "granted");
  permissionListeners.forEach((listener) => listener());
}

export function disableRestNotifications() {
  notifications.set(false);
}

async function notify() {
  // Na widocznej karcie wystarczy dźwięk i pasek.
  if (document.visibilityState === "visible") return;
  if (!notifications.get() || permission() !== "granted") return;
  const title = "Koniec przerwy";
  const options = { body: "Czas na kolejną serię.", tag: "pulse-rest", icon: "/icon-192.png" };
  try {
    // Chrome na Androidzie pozwala na powiadomienia tylko przez service workera.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Zostają dźwięk i wibracja.
  }
}

export function signalRestEnd() {
  if (typeof navigator.vibrate === "function") navigator.vibrate([200, 100, 200]);
  beep();
  void notify();
}
