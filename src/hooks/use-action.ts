"use client";

import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

interface RunOptions<T> {
  success?: string | ((data: T) => string);
  /** Dodaje do toastu przycisk „Cofnij”, który uruchamia zwróconą akcję. */
  undo?: (data: T) => Promise<ActionResult<unknown>>;
  onSuccess?: (data: T) => void;
  onError?: () => void;
}

const UNDO_MS = 12_000;

/** Uruchamia Server Action w tranzycji i pokazuje toast z wynikiem. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const run = useCallback(
    <T,>(action: () => Promise<ActionResult<T>>, options: RunOptions<T> = {}) => {
      startTransition(async () => {
        const result = await settle(action);
        if (!result.ok) {
          toast.error(result.error);
          options.onError?.();
          return;
        }
        const { success, undo } = options;
        if (success) {
          toast.success(typeof success === "function" ? success(result.data) : success, {
            ...(undo && {
              duration: UNDO_MS,
              action: {
                label: "Cofnij",
                onClick: () => {
                  startTransition(async () => {
                    const undone = await settle(() => undo(result.data));
                    if (undone.ok) toast.success("Cofnięto.");
                    else toast.error(undone.error);
                  });
                },
              },
            }),
          });
        }
        options.onSuccess?.(result.data);
      });
    },
    [],
  );
  return { pending, run };
}

async function settle<T>(action: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await action();
  } catch {
    return { ok: false, error: "Brak połączenia z aplikacją. Spróbuj ponownie." };
  }
}
