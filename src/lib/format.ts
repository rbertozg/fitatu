/** Deterministyczne formatowanie liczb (`1 234,5`) — identyczne w Node i przeglądarce. */
export function formatNumber(value: number, maxDecimals = 0): string {
  const rounded = Number(value.toFixed(maxDecimals));
  const [whole, fraction] = Math.abs(rounded).toString().split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${rounded < 0 ? "−" : ""}${grouped}${fraction ? `,${fraction}` : ""}`;
}

/** Polska odmiana: `plural(5, "dzień", "dni", "dni")` → `dni`. */
export function plural(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(count);
  if (n === 1) return one;
  const last = n % 10;
  const lastTwo = n % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

/** Przyjmuje `82,5` i `82.5`; zwraca `null` dla pustych i niepoprawnych wartości. */
export function parseDecimal(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d*)?$|^-?\.\d+$/.test(normalized)) return null;
  return Number(normalized);
}
