import type { ReactNode } from "react";

/** Liczba z podpisem; używaj wewnątrz `<dl>`. */
export function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  );
}
