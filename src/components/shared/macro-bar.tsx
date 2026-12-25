import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type MacroKind = "kcal" | "protein" | "carbs" | "fat";

const BAR_COLOR: Record<MacroKind, string> = {
  kcal: "bg-heat-3",
  protein: "bg-protein",
  carbs: "bg-carbs",
  fat: "bg-fat",
};

/** Pasek „wartość / cel” wspólny dla dziennika i pulpitu. */
export function MacroBar({
  kind, label, value, target, unit = "g", className,
}: {
  kind: MacroKind;
  label: string;
  value: number;
  target: number;
  unit?: string;
  className?: string;
}) {
  const percent = target > 0 ? (value / target) * 100 : 0;
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">
          <span className="font-medium text-foreground">{formatNumber(value)}</span> /{" "}
          {formatNumber(target)} {unit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(percent))}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn("h-full rounded-full transition-[width]", BAR_COLOR[kind])}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
    </div>
  );
}
