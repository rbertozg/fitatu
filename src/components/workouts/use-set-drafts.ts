import { useRef, useState } from "react";
import { saveSet } from "@/actions/workouts";
import { useAction } from "@/hooks/use-action";
import type { ActiveSet } from "@/lib/workout-queries";
import { parseDraft, toDraft, type SetDraft, type SetPayload } from "./set-draft";

/**
 * Wartości wpisane w pola serii. Mają pierwszeństwo przed danymi z serwera, więc
 * odświeżenie po zapisie ich nie nadpisze, a nieudany zapis niczego nie kasuje.
 */
export function useSetDrafts() {
  const { run } = useAction();
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({});
  const [unsaved, setUnsaved] = useState<ReadonlySet<string>>(new Set());
  // Ref daje handlerom stan aktualny jeszcze przed renderem (Enter zalicza serię
  // i w tej samej chwili wywołuje blur).
  const latest = useRef(drafts);
  const sent = useRef(new Map<string, SetPayload>());

  const current = (set: ActiveSet) => latest.current[set.id] ?? toDraft(set);

  function change(set: ActiveSet, patch: Partial<SetDraft>) {
    latest.current = { ...latest.current, [set.id]: { ...current(set), ...patch } };
    setDrafts(latest.current);
  }

  function markUnsaved(setId: string, failed: boolean) {
    setUnsaved((previous) => {
      if (previous.has(setId) === failed) return previous;
      const next = new Set(previous);
      if (failed) next.add(setId);
      else next.delete(setId);
      return next;
    });
  }

  function commit(set: ActiveSet) {
    const draft = current(set);
    const values = parseDraft(draft);
    if (!values) return;
    const next: SetPayload = {
      ...values,
      completed: draft.completed,
      isWarmup: draft.isWarmup,
    };
    const previous = sent.current.get(set.id) ?? set;
    change(set, toDraft(next));
    if (
      previous.weightKg === next.weightKg &&
      previous.reps === next.reps &&
      previous.completed === next.completed &&
      previous.isWarmup === next.isWarmup
    ) {
      markUnsaved(set.id, false);
      return;
    }
    sent.current.set(set.id, next);
    run(() => saveSet({ setId: set.id, ...next }), {
      onSuccess: () => markUnsaved(set.id, false),
      onError: () => {
        // Kolejne opuszczenie pola albo „Ponów” wyśle serię jeszcze raz.
        sent.current.delete(set.id);
        markUnsaved(set.id, true);
      },
    });
  }

  return {
    /** Do renderowania. */
    shown: (set: ActiveSet) => drafts[set.id] ?? toDraft(set),
    /** Do handlerów. */
    current,
    change,
    commit,
    unsaved,
  };
}
