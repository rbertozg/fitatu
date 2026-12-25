/** Szybka ocena pliku w przeglądarce, do podglądu. Pełną walidację robi serwer. */
export interface BackupPreview {
  body: string;
  exportedAt: string | null;
  foodLogs: number;
  workouts: number;
  habitLogs: number;
  weights: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function readBackupFile(file: File): Promise<BackupPreview | null> {
  const body = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.app !== "pulse" || !isRecord(parsed.data)) return null;
  const { data, exportedAt } = parsed;
  const count = (key: string) => {
    const rows = data[key];
    return Array.isArray(rows) ? rows.length : 0;
  };
  return {
    body,
    exportedAt: typeof exportedAt === "string" ? exportedAt.slice(0, 10) : null,
    foodLogs: count("foodLogs"),
    workouts: count("workoutSessions"),
    habitLogs: count("habitLogs"),
    weights: count("bodyMetrics"),
  };
}

export async function readApiError(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  return isRecord(body) && typeof body.error === "string" ? body.error : fallback;
}
