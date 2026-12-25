import { formatNumber, parseDecimal } from "@/lib/format";
import type { ActiveSet, SetValues } from "@/lib/workout-queries";

/** Seria tak, jak jest wpisana w polach. */
export interface SetDraft {
  weight: string;
  reps: string;
  completed: boolean;
  isWarmup: boolean;
}

export type SetPayload = Omit<ActiveSet, "id">;

/** Zero pokazujemy jako puste pole, żeby nie trzeba go było kasować. */
export function toDraft(set: SetPayload): SetDraft {
  return {
    weight: set.weightKg > 0 ? formatNumber(set.weightKg, 2) : "",
    reps: set.reps > 0 ? String(set.reps) : "",
    completed: set.completed,
    isWarmup: set.isWarmup,
  };
}

/** Puste pole oznacza zero (np. ćwiczenie bez obciążenia). */
export function parseWeight(text: string): number | null {
  if (text.trim() === "") return 0;
  const value = parseDecimal(text);
  if (value === null || value < 0 || value > 1000) return null;
  return Math.round(value * 100) / 100;
}

export function parseReps(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  if (!/^\d{1,4}$/.test(trimmed) || Number(trimmed) > 1000) return null;
  return Number(trimmed);
}

/** `null`, gdy wartości nie nadają się do zapisu. */
export function parseDraft(draft: SetDraft): SetValues | null {
  const weightKg = parseWeight(draft.weight);
  const reps = parseReps(draft.reps);
  if (weightKg === null || reps === null || (draft.completed && reps === 0)) return null;
  return { weightKg, reps };
}

/** Czy serię da się zaliczyć z tym, co jest w polach. */
export function canComplete(draft: SetDraft): boolean {
  return parseDraft({ ...draft, completed: true }) !== null;
}

export interface WorkoutTotals {
  /** Serie robocze: zaliczone i wszystkie. */
  done: number;
  total: number;
  volumeKg: number;
}

export function sumDrafts(drafts: readonly SetDraft[]): WorkoutTotals {
  const working = drafts.filter((draft) => !draft.isWarmup);
  const done = working.filter((draft) => draft.completed);
  const volumeKg = done.reduce((sum, draft) => {
    const values = parseDraft(draft);
    return values ? sum + values.weightKg * values.reps : sum;
  }, 0);
  return { done: done.length, total: working.length, volumeKg };
}

export type SetField = "weight" | "reps";

export const setInputId = (setId: string, field: SetField) => `set-${setId}-${field}`;

export function focusSetInput(setId: string, field: SetField) {
  document.getElementById(setInputId(setId, field))?.focus();
}
