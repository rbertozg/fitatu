import "dotenv/config";
import path from "node:path";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { databaseErrorKind, db } from "./index";

const migrationsFolder = path.resolve("drizzle");

/**
 * Baza założona przez `db:push` ma tabele, ale nie ma dziennika migracji.
 * Oznaczamy wtedy pierwszą migrację jako wykonaną, żeby kolejne mogły przejść.
 */
async function adoptPushedDatabase() {
  const { rows } = await db.execute<{ journal: string | null; tables: string | null; current: boolean }>(sql`
    select to_regclass('drizzle.__drizzle_migrations')::text as journal,
           to_regclass('public.user_settings')::text as tables,
           to_regclass('public.goal_history') is not null as current`);
  const [state] = rows;
  if (state.journal !== null || state.tables === null) return;
  if (!state.current) {
    throw new Error("Tabele są ze starszej wersji Pulse. Uruchom raz: npm run db:push, a potem ponownie to polecenie.");
  }
  const [first] = readMigrationFiles({ migrationsFolder });
  await db.transaction(async (tx) => {
    await tx.execute(sql`create schema if not exists drizzle`);
    await tx.execute(
      sql`create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)`,
    );
    await tx.execute(
      sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${first.hash}, ${first.folderMillis})`,
    );
  });
}

adoptPushedDatabase()
  .then(() => migrate(db, { migrationsFolder }))
  .then(() => console.log("Gotowe: baza ma aktualny schemat."))
  .catch((error: unknown) => {
    if (databaseErrorKind(error) === "connection") {
      console.error("Brak połączenia z lokalną bazą PostgreSQL. Uruchom: docker compose up -d --wait");
    } else {
      console.error(error instanceof Error ? error.message : error);
    }
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
