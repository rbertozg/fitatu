import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getDatabaseUrl } from "./connection";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pulsePool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: getDatabaseUrl(),
    max: 10,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 20_000,
    idle_in_transaction_session_timeout: 30_000,
    application_name: "pulse",
  });
  // Bez tego zerwanie bezczynnego połączenia (np. restart kontenera) ubija proces.
  pool.on("error", (error) => console.error("[pulse] Utracono połączenie z bazą:", error.message));
  return pool;
}

const pool = globalForDb.pulsePool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pulsePool = pool;

export const db = drizzle(pool, { schema });
export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export { DB_CONNECTION_DIGEST, DB_SCHEMA_DIGEST, databaseErrorKind, withDb } from "./errors";
