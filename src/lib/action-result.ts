import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { databaseErrorKind } from "@/db/errors";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

/** Błąd z komunikatem po polsku przeznaczonym dla użytkownika. */
export class UserError extends Error {}

/**
 * Wspólna obsługa Server Actions: wynik zamiast wyjątku (w produkcji Next.js
 * ukrywa treść wyjątków) oraz odświeżenie wszystkich widoków po mutacji.
 */
export async function runAction<T>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await run();
    // Dzienne podsumowanie jest też w sidebarze, stąd odświeżenie całego layoutu.
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Nieprawidłowe dane." };
    }
    if (databaseErrorKind(error)) {
      return { ok: false, error: "Brak połączenia z lokalną bazą PostgreSQL." };
    }
    console.error("[pulse] Błąd akcji:", error);
    return { ok: false, error: "Coś poszło nie tak. Spróbuj ponownie." };
  }
}
