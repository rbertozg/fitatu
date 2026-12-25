export const DB_CONNECTION_DIGEST = "PULSE_DB_CONNECTION";
export const DB_SCHEMA_DIGEST = "PULSE_DB_SCHEMA";

const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EPIPE",
  "28P01", // błędne hasło
  "28000",
  "3D000", // brak bazy
  "57P01",
  "57P03", // serwer startuje
  "08006",
]);
const SCHEMA_CODES = new Set(["42P01", "42703", "42704"]); // brak tabeli / kolumny / typu
const CONNECTION_MESSAGE = /connection terminated|timeout exceeded when trying to connect/i;

export type DatabaseErrorKind = "connection" | "schema";

/** Rozpoznaje błąd po całym łańcuchu `cause` (Drizzle opakowuje błędy `pg`). */
export function databaseErrorKind(error: unknown): DatabaseErrorKind | null {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current instanceof Error; depth++) {
    const code = "code" in current ? String(current.code) : "";
    if (CONNECTION_CODES.has(code) || CONNECTION_MESSAGE.test(current.message)) return "connection";
    if (SCHEMA_CODES.has(code)) return "schema";
    current = current.cause;
  }
  return null;
}

class DatabaseError extends Error {
  constructor(
    message: string,
    /** Next.js przekazuje `digest` do `error.tsx` także w buildzie produkcyjnym. */
    readonly digest: string,
    cause: unknown,
  ) {
    super(message, { cause });
    this.name = "DatabaseError";
  }
}

/** Opakowuje odczyty stron, by `error.tsx` mógł pokazać instrukcję startu bazy. */
export async function withDb<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const kind = databaseErrorKind(error);
    if (kind === "connection") {
      throw new DatabaseError(
        "Brak połączenia z lokalną bazą PostgreSQL",
        DB_CONNECTION_DIGEST,
        error,
      );
    }
    if (kind === "schema") {
      throw new DatabaseError("Baza nie ma jeszcze tabel Pulse", DB_SCHEMA_DIGEST, error);
    }
    throw error;
  }
}
