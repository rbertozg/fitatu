import type { Macros } from "@/lib/fitness";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const PARTS = [
  { key: "proteinG", short: "B", label: "Białko", color: "text-protein" },
  { key: "carbsG", short: "W", label: "Węglowodany", color: "text-carbs" },
  { key: "fatG", short: "T", label: "Tłuszcz", color: "text-fat" },
] as const;

/** Zwarty zapis `190 g  520 kcal  B 30  W 40  T 20`; `grams` i kalorie są opcjonalne. */
export function MacroLine({
  macros, grams = null, showKcal = true, decimals = 0, className,
}: {
  macros: Macros;
  grams?: number | null;
  showKcal?: boolean;
  decimals?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground tabular-nums",
        className,
      )}
    >
      {grams !== null && <span className="text-foreground">{formatNumber(grams, 1)} g</span>}
      {showKcal && (
        <span className="font-medium text-foreground">{formatNumber(macros.kcal)} kcal</span>
      )}
      {PARTS.map(({ key, short, label, color }) => (
        <span key={key} className="whitespace-nowrap">
          <abbr title={label} className={cn("no-underline", color)}>
            {short}
          </abbr>{" "}
          {formatNumber(macros[key], decimals)}
        </span>
      ))}
    </span>
  );
}
