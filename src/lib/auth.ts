export const DEFAULT_USER_ID = "owner";

/**
 * Jedyny punkt ustalania tożsamości. W MVP zawsze zwraca właściciela;
 * docelowo wystarczy tu odczytać sesję (np. `better-auth`).
 */
export async function getCurrentUserId(): Promise<string> {
  return DEFAULT_USER_ID;
}
