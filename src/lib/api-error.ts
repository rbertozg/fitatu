import { databaseErrorKind } from "@/db/errors";

export const NO_STORE = { "Cache-Control": "no-store" };

export function jsonError(error: string, status: number): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** Odpowiedź dla nieoczekiwanego błędu w Route Handlerze; szczegóły tylko w logu. */
export function apiFailure(error: unknown, fallback: string): Response {
  const kind = databaseErrorKind(error);
  if (kind === "connection") return jsonError("Brak połączenia z lokalną bazą PostgreSQL.", 503);
  if (kind === "schema") return jsonError("Baza nie ma jeszcze tabel Pulse.", 503);
  console.error("[pulse] Błąd API:", error);
  return jsonError(fallback, 500);
}
