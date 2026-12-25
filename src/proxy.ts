import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

const digest = (value: string) => createHash("sha256").update(value).digest();

function hasValidPassword(header: string | null, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  // Nazwa użytkownika jest dowolna: aplikacja ma jednego właściciela.
  const given = decoded.slice(decoded.indexOf(":") + 1);
  return timingSafeEqual(digest(given), digest(password));
}

/**
 * Bez hasła aplikacja odpowiada tylko na tym komputerze. Sprawdzenie `Host`
 * chroni też przed DNS rebinding, czyli obcą stroną podszywającą się pod localhost.
 */
function denyAccess(request: NextRequest): NextResponse | null {
  const password = process.env.PULSE_PASSWORD;
  if (!password) {
    if (LOOPBACK.test(request.headers.get("host") ?? "")) return null;
    return new NextResponse(
      "Pulse bez hasła działa tylko na komputerze, na którym jest uruchomiony. Ustaw PULSE_PASSWORD w pliku .env.",
      { status: 403 },
    );
  }
  if (hasValidPassword(request.headers.get("authorization"), password)) return null;
  return new NextResponse("Podaj hasło do Pulse.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Pulse", charset="UTF-8"' },
  });
}

/** Zapis wywołany z obcej strony (CSRF). */
function isForeignWrite(request: NextRequest): boolean {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return false;
  return !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host");
}

export function proxy(request: NextRequest) {
  const denied = denyAccess(request);
  if (denied) return denied;
  if (isForeignWrite(request)) return new NextResponse("Niedozwolone źródło żądania.", { status: 403 });

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Wykresy i biblioteka komponentów pozycjonują elementy stylami inline.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Zasoby statyczne, instalacja PWA i health-check działają bez hasła.
  matcher: [
    "/((?!_next/static|_next/image|api/health$|sw\\.js$|offline\\.html$|manifest\\.webmanifest$|icon|apple-icon).*)",
  ],
};
