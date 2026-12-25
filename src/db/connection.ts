const DEFAULT_URL = "postgresql://postgres:postgres@localhost:5432/pulse";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Pulse działa wyłącznie na lokalnej bazie — zdalny host jest odrzucany. */
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL || DEFAULT_URL;
  if (!URL.canParse(url)) {
    throw new Error("DATABASE_URL ma błędny format. Wzór: postgresql://użytkownik:hasło@localhost:5432/pulse");
  }
  if (!LOCAL_HOSTS.has(new URL(url).hostname)) {
    throw new Error("DATABASE_URL musi wskazywać lokalną bazę PostgreSQL (localhost).");
  }
  return url;
}
