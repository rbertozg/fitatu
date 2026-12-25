import type { ActiveExercise, ActiveSet } from "@/lib/workout-queries";

/** Zmiany składu treningu pokazywane od razu, zanim odpowie serwer. */
export type SessionChange =
  | { kind: "add-set"; exerciseId: string; index: number; set: ActiveSet }
  | { kind: "remove-set"; setId: string }
  | { kind: "remove-exercise"; exerciseId: string }
  | { kind: "reorder"; exerciseIds: string[] };

export function applySessionChange(
  exercises: ActiveExercise[],
  change: SessionChange,
): ActiveExercise[] {
  switch (change.kind) {
    case "add-set":
      return exercises.map((exercise) =>
        exercise.exerciseId === change.exerciseId &&
        !exercise.sets.some((set) => set.id === change.set.id)
          ? { ...exercise, sets: exercise.sets.toSpliced(change.index, 0, change.set) }
          : exercise,
      );
    case "remove-set":
      return exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.filter((set) => set.id !== change.setId),
      }));
    case "remove-exercise":
      return exercises.filter((exercise) => exercise.exerciseId !== change.exerciseId);
    case "reorder": {
      const position = ({ exerciseId }: ActiveExercise) => {
        const index = change.exerciseIds.indexOf(exerciseId);
        return index === -1 ? exercises.length : index;
      };
      return exercises.toSorted((a, b) => position(a) - position(b));
    }
  }
}

/** Działa też bez HTTPS w sieci domowej, gdzie `crypto.randomUUID` jest niedostępne. */
export function newSetId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
