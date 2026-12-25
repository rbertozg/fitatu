import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { apiFailure, jsonError, NO_STORE } from "@/lib/api-error";
import { getCurrentUserId } from "@/lib/auth";
import { parseBackup, restoreBackup } from "@/lib/backup";

export const dynamic = "force-dynamic";

/** Kody klasy 22 i 23: zła wartość albo złamane powiązanie między tabelami. */
function isInconsistentData(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < 6 && current instanceof Error; depth++) {
    if ("code" in current && /^2[23]/.test(String(current.code))) return true;
    current = current.cause;
  }
  return false;
}

export async function POST(request: Request): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return jsonError("Plik nie jest poprawnym JSON-em albo jest większy niż 50 MB.", 400);
  }
  try {
    const backup = parseBackup(input);
    await restoreBackup(await getCurrentUserId(), backup);
    revalidatePath("/", "layout");
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof ZodError) {
      const [issue] = error.issues;
      const place = issue.path.length > 1 ? ` (${issue.path.slice(1).join(" › ")})` : "";
      return jsonError(`Kopia jest uszkodzona: ${issue.message}${place}. Dane bez zmian.`, 400);
    }
    if (isInconsistentData(error)) {
      return jsonError("Kopia jest niespójna: brakuje w niej części powiązanych wpisów. Dane bez zmian.", 400);
    }
    return apiFailure(error, "Nie udało się odtworzyć kopii. Dane bez zmian.");
  }
}
