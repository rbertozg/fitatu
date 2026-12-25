import { getDatabaseUrl } from "@/db/connection";

const MIN_PASSWORD_LENGTH = 12;

function assertConfig() {
  getDatabaseUrl();
  const password = process.env.PULSE_PASSWORD;
  if (password && password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`PULSE_PASSWORD musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`);
  }
}

/**
 * Błędna konfiguracja ma zatrzymać start serwera. Sam wyjątek nie wystarcza:
 * `next start` działa wtedy dalej i na każde żądanie odpowiada błędem 500.
 */
export function checkConfig() {
  try {
    assertConfig();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") throw error;
    console.error(`[pulse] ${error instanceof Error ? error.message : String(error)} Popraw plik .env.`);
    process.exit(1);
  }
}
