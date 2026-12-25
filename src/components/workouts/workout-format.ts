import { formatNumber, plural } from "@/lib/format";
import type { SetValues } from "@/lib/workout-queries";

export const MUSCLE_GROUPS = [
  "Klatka piersiowa",
  "Plecy",
  "Barki",
  "Biceps",
  "Triceps",
  "Nogi",
  "Pośladki",
  "Łydki",
  "Brzuch",
  "Całe ciało",
  "Inne",
] as const;

export function formatKg(value: number, maxDecimals = 2): string {
  return `${formatNumber(value, maxDecimals)}\u00a0kg`;
}

/** `70 kg × 8` (łamie się najwyżej przed „×”) albo `8 powt.` bez obciążenia. */
export function formatSet({ weightKg, reps }: SetValues): string {
  if (weightKg === 0) return `${reps}\u00a0powt.`;
  return `${formatKg(weightKg)} ×\u00a0${reps}`;
}

/** `8` lub `6–8` */
export function formatRange(min: number, max: number): string {
  return min === max ? String(min) : `${min}–${max}`;
}

/** `80 kg × 8, 8, 7 · 75 kg × 10` — kolejne serie z tym samym ciężarem razem. */
export function formatSets(sets: readonly SetValues[]): string {
  const groups: { weightKg: number; reps: number[] }[] = [];
  for (const { weightKg, reps } of sets) {
    const current = groups.at(-1);
    if (current?.weightKg === weightKg) current.reps.push(reps);
    else groups.push({ weightKg, reps: [reps] });
  }
  return groups
    .map(({ weightKg, reps }) => {
      const weight = weightKg > 0 ? formatKg(weightKg) : "bez obciążenia";
      return `${weight} × ${reps.join(", ")}`;
    })
    .join(" · ");
}

const pad = (value: number) => String(value).padStart(2, "0");

/** `1:05` lub `1:02:05` */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
}

/** `45 min`, `1 h` lub `1 h 5 min` */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = `${minutes % 60}\u00a0min`;
  if (hours === 0) return rest;
  return minutes % 60 === 0 ? `${hours}\u00a0h` : `${hours}\u00a0h ${rest}`;
}

/** Porównywanie bez wielkości liter i polskich znaków („sciaganie” znajdzie „Ściąganie”). */
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** `6 ćwiczeń, 20 serii` */
export function planSize(exercises: readonly { targetSets: number }[]): string {
  const sets = exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
  const count = exercises.length;
  return `${count} ${plural(count, "ćwiczenie", "ćwiczenia", "ćwiczeń")}, ${sets} ${plural(sets, "seria", "serie", "serii")}`;
}
