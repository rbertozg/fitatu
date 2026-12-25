import { apiFailure, NO_STORE } from "@/lib/api-error";
import { getCurrentUserId } from "@/lib/auth";
import { createBackup } from "@/lib/backup";
import { todayString } from "@/lib/date";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const backup = await createBackup(await getCurrentUserId());
    return new Response(JSON.stringify(backup), {
      headers: {
        ...NO_STORE,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="pulse-kopia-${todayString()}.json"`,
      },
    });
  } catch (error) {
    return apiFailure(error, "Nie udało się przygotować kopii zapasowej.");
  }
}
