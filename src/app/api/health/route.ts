import { sql } from "drizzle-orm";
import { databaseErrorKind, db } from "@/db";
import { userSettings } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Sprawdza bazę razem z tabelami; używa go healthcheck kontenera. */
export async function GET(): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    await db.select({ ok: sql`1` }).from(userSettings).limit(1);
    return Response.json({ status: "ok" }, { headers });
  } catch (error) {
    return Response.json(
      { status: "error", database: databaseErrorKind(error) ?? "unknown" },
      { status: 503, headers },
    );
  }
}
