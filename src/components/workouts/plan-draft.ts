import type { savePlan } from "@/actions/workouts";
import type { ExerciseOption, Plan } from "@/lib/workout-queries";

export interface DraftRow {
  exerciseId: string;
  name: string;
  sets: string;
  repsMin: string;
  repsMax: string;
  /** `null` = ostatnio wybrana w liczniku. */
  restSeconds: number | null;
}

export interface PlanDraft {
  name: string;
  description: string;
  rows: DraftRow[];
}

export interface Editor {
  /** `null` = nowy, jeszcze niezapisany plan. */
  planId: string | null;
  draft: PlanDraft;
  baseline: PlanDraft;
}

type PlanInput = Parameters<typeof savePlan>[0];

const EMPTY_DRAFT: PlanDraft = { name: "", description: "", rows: [] };

export const newPlanEditor = (): Editor => ({
  planId: null,
  draft: EMPTY_DRAFT,
  baseline: EMPTY_DRAFT,
});

export function editPlan(plan: Plan): Editor {
  const draft: PlanDraft = {
    name: plan.name,
    description: plan.description,
    rows: plan.exercises.map((exercise) => ({
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      sets: String(exercise.targetSets),
      repsMin: String(exercise.targetRepsMin),
      repsMax: String(exercise.targetRepsMax),
      restSeconds: exercise.restSeconds,
    })),
  };
  return { planId: plan.id, draft, baseline: draft };
}

export const newRow = ({ id, name }: ExerciseOption): DraftRow => ({
  exerciseId: id,
  name,
  sets: "3",
  repsMin: "8",
  repsMax: "12",
  restSeconds: null,
});

export function isDirty(editor: Editor | null): boolean {
  return editor !== null && JSON.stringify(editor.draft) !== JSON.stringify(editor.baseline);
}

function parseCount(text: string, limit: number): number | null {
  const value = /^\d{1,3}$/.test(text.trim()) ? Number(text.trim()) : 0;
  return value >= 1 && value <= limit ? value : null;
}

export function parseRow(row: DraftRow) {
  const sets = parseCount(row.sets, 20);
  const repsMin = parseCount(row.repsMin, 100);
  const repsMax = parseCount(row.repsMax, 100);
  return {
    sets,
    repsMin,
    repsMax,
    rangeError: repsMin !== null && repsMax !== null && repsMin > repsMax,
  };
}

/** Dane do zapisu albo komunikat, co poprawić. */
export function toPlanInput({ planId, draft }: Editor): PlanInput | string {
  if (!draft.name.trim()) return "Podaj nazwę planu.";
  if (draft.rows.length === 0) return "Dodaj do planu co najmniej jedno ćwiczenie.";
  const exercises: PlanInput["exercises"] = [];
  for (const row of draft.rows) {
    const { sets, repsMin, repsMax, rangeError } = parseRow(row);
    if (sets === null || repsMin === null || repsMax === null) {
      return `${row.name}: podaj 1–20 serii i 1–100 powtórzeń.`;
    }
    if (rangeError) return `${row.name}: minimum powtórzeń nie może przekraczać maksimum.`;
    exercises.push({
      exerciseId: row.exerciseId,
      targetSets: sets,
      targetRepsMin: repsMin,
      targetRepsMax: repsMax,
      restSeconds: row.restSeconds,
    });
  }
  return { id: planId, name: draft.name, description: draft.description, exercises };
}

// Niezapisany plan przeżywa wyjście przyciskiem „wstecz”, którego nie da się zatrzymać pytaniem.
let parked: Editor | null = null;
const blockUnload = (event: BeforeUnloadEvent) => event.preventDefault();

export const parkedEditor = () => parked;

export function parkEditor(editor: Editor | null) {
  parked = editor;
  if (editor) window.addEventListener("beforeunload", blockUnload);
  else window.removeEventListener("beforeunload", blockUnload);
}
