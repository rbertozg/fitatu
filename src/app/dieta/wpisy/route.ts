import type { NextRequest } from "next/server";
import { databaseErrorKind } from "@/db/errors";
import { getDiaryEntries } from "@/lib/nutrition-queries";
import { dateSchema } from "@/lib/validation";

/** Wpisy z jednego dnia: podgląd tego, co skopiuje okno „Kopiuj”. */
export async function GET(request: NextRequest) {
  const date = dateSchema.safeParse(request.nextUrl.searchParams.get("date"));
  if (!date.success) return Response.json({ error: "Nieprawidłowa data." }, { status: 400 });
  try {
    return Response.json({ entries: await getDiaryEntries(date.data) });
  } catch (error) {
    if (databaseErrorKind(error)) {
      return Response.json({ error: "Brak połączenia z lokalną bazą PostgreSQL." }, { status: 503 });
    }
    console.error("[pulse] Błąd odczytu wpisów:", error);
    return Response.json({ error: "Nie udało się wczytać tego dnia." }, { status: 500 });
  }
}
