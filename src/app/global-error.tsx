"use client";

import { useEffect } from "react";

/** Ostatnia linia obrony: błąd w samym layoucie, więc bez stylów aplikacji. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pl">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#0d1117",
          color: "#e6edf3",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <title>Błąd · Pulse</title>
        <main role="alert" style={{ maxWidth: 420, padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Pulse nie może się uruchomić</h1>
          <p style={{ color: "#9198a1", lineHeight: 1.5 }}>
            Szczegóły są w konsoli serwera. Zapisane dane są bezpieczne w bazie.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minHeight: 44,
              padding: "0 16px",
              border: 0,
              borderRadius: 8,
              background: "#238636",
              color: "#fff",
              font: "inherit",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Spróbuj ponownie
          </button>
        </main>
      </body>
    </html>
  );
}
