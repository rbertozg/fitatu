import "dotenv/config";
import { eq } from "drizzle-orm";
import { DEFAULT_USER_ID } from "@/lib/auth";
import { todayString } from "@/lib/date";
import { databaseErrorKind, db } from "./index";
import * as schema from "./schema";
import { buildCatalog, buildHistory } from "./seed-data";

const CHUNK_SIZE = 500;

function chunks<T>(rows: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(rows.length / CHUNK_SIZE) }, (_, i) =>
    rows.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
  );
}

/**
 * Idempotentny: katalog ma stałe identyfikatory i `ON CONFLICT DO NOTHING`,
 * a historia powstaje tylko wtedy, gdy użytkownik nie ma jeszcze żadnych wpisów.
 * Całość w jednej transakcji, więc błąd nie zostawia połowy danych.
 * `--bez-historii` wgrywa sam katalog: produkty, ćwiczenia, plany i nawyki.
 */
async function seed() {
  const today = todayString();
  const catalogOnly = process.argv.includes("--bez-historii");
  const catalog = buildCatalog(today);

  const historyAdded = await db.transaction(async (tx) => {
    await tx.insert(schema.userSettings).values(catalog.settings).onConflictDoNothing();
    await tx.insert(schema.products).values(catalog.products).onConflictDoNothing();
    await tx.insert(schema.mealTemplates).values(catalog.mealTemplates).onConflictDoNothing();
    await tx.insert(schema.mealTemplateItems).values(catalog.mealTemplateItems).onConflictDoNothing();
    await tx.insert(schema.exercises).values(catalog.exercises).onConflictDoNothing();
    await tx.insert(schema.workoutPlans).values(catalog.workoutPlans).onConflictDoNothing();
    await tx.insert(schema.workoutPlanExercises).values(catalog.workoutPlanExercises).onConflictDoNothing();
    await tx
      .insert(schema.habits)
      // Bez historii nawyki zaczynają się dziś, żeby nie było 90 niezaliczonych dni.
      .values(catalogOnly ? catalog.habits.map((habit) => ({ ...habit, createdDate: today })) : catalog.habits)
      .onConflictDoNothing();

    if (catalogOnly) return false;
    for (const table of [schema.foodLogs, schema.habitLogs, schema.workoutSessions, schema.bodyMetrics, schema.restDays]) {
      if ((await tx.$count(table, eq(table.userId, DEFAULT_USER_ID))) > 0) return false;
    }

    const history = buildHistory(today);
    for (const rows of chunks(history.foodLogs)) await tx.insert(schema.foodLogs).values(rows);
    for (const rows of chunks(history.habitLogs)) await tx.insert(schema.habitLogs).values(rows);
    for (const rows of chunks(history.workoutSessions)) await tx.insert(schema.workoutSessions).values(rows);
    for (const rows of chunks(history.workoutSets)) await tx.insert(schema.workoutSets).values(rows);
    await tx.insert(schema.restDays).values(history.restDays);
    await tx.insert(schema.bodyMetrics).values(history.bodyMetrics);
    return true;
  });

  if (historyAdded) console.log("Gotowe: katalog i 90 dni przykładowej historii zapisane.");
  else if (catalogOnly) console.log("Gotowe: katalog zapisany, bez historii.");
  else console.log("Katalog sprawdzony. Historia już istnieje, więc nic nie dopisano.");
}

seed()
  .catch((error: unknown) => {
    const kind = databaseErrorKind(error);
    if (kind === "connection") {
      console.error("Brak połączenia z lokalną bazą PostgreSQL. Uruchom: docker compose up -d --wait");
    } else if (kind === "schema") {
      console.error("Baza nie ma tabel. Uruchom: npm run db:migrate");
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
