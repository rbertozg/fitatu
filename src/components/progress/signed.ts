import { formatNumber } from "@/lib/format";

/** Zmiana ze znakiem: `+0,4`, `−1,2`, `0`. */
export function formatSigned(value: number, maxDecimals: number): string {
  const text = formatNumber(value, maxDecimals);
  return Number(value.toFixed(maxDecimals)) > 0 ? `+${text}` : text;
}
