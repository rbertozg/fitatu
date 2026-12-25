"use client";

import { useEffect } from "react";
import { DatabaseZap, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DB_CONNECTION_DIGEST, DB_SCHEMA_DIGEST } from "@/db/errors";

const COMMANDS = [
  { command: "docker compose up -d --wait", description: "uruchamia lokalny kontener pulse_postgres" },
  { command: "npm run db:migrate", description: "tworzy lub aktualizuje tabele" },
  { command: "npm run db:seed", description: "tylko za pierwszym razem: wgrywa dane startowe" },
];

function digestOf(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) return String(error.digest);
  return undefined;
}

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = digestOf(error);
  const isConnection = digest === DB_CONNECTION_DIGEST;
  const isDatabase = isConnection || digest === DB_SCHEMA_DIGEST;
  const Icon = isDatabase ? DatabaseZap : TriangleAlert;

  return (
    <section role="alert" className="mx-auto mt-10 max-w-xl rounded-xl border bg-card p-6 md:p-8">
      <Icon className="size-8 text-carbs" aria-hidden />
      <h2 className="mt-4 text-xl font-semibold">
        {isConnection && "Brak połączenia z lokalną bazą PostgreSQL"}
        {digest === DB_SCHEMA_DIGEST && "Baza nie ma jeszcze tabel Pulse"}
        {!isDatabase && "Nie udało się wczytać widoku"}
      </h2>
      {isDatabase ? (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Uruchom kolejno te polecenia w katalogu projektu:
          </p>
          <ol className="mt-4 space-y-2">
            {COMMANDS.map(({ command, description }) => (
              <li key={command} className="rounded-md border bg-background px-3 py-2">
                <code className="font-mono text-sm">{command}</code>
                <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          Wystąpił nieoczekiwany błąd. Szczegóły są w konsoli serwera
          {digest ? ` (kod: ${digest})` : ""}.
        </p>
      )}
      <Button className="mt-6" onClick={() => retry()}>
        <RotateCw aria-hidden />
        Spróbuj ponownie
      </Button>
    </section>
  );
}
