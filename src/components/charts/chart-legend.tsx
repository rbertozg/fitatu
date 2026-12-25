export interface LegendItem {
  label: string;
  /** Kolor CSS, zwykle `var(--token)`. */
  color: string;
  shape?: "square" | "line" | "dot" | "outline";
}

function Swatch({ color, shape }: { color: string; shape: NonNullable<LegendItem["shape"]> }) {
  switch (shape) {
    case "line":
      return <span className="w-4 border-t-2" style={{ borderColor: color }} />;
    case "dot":
      return <span className="size-2 rounded-full" style={{ backgroundColor: color }} />;
    case "outline":
      return <span className="size-2.5 rounded-[2px] border border-dashed" style={{ borderColor: color }} />;
    default:
      return <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: color }} />;
  }
}

export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(({ label, color, shape = "square" }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden className="contents">
            <Swatch color={color} shape={shape} />
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}
