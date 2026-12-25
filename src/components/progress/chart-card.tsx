"use client";

import { useState, type ReactNode } from "react";
import { ChartNoAxesCombined, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Stat {
  label: string;
  value: string;
  note?: string;
}

/** Te same liczby co na wykresie: dla czytników ekranu i dokładnych wartości. */
export interface ChartTable {
  columns: readonly string[];
  /** Pierwsza kolumna nazywa wiersz (i jest jego kluczem), najnowsze na górze. */
  rows: readonly (readonly string[])[];
}

function DataTable({ title, table }: { title: string; table: ChartTable }) {
  return (
    // Wysokość wykresu z legendą, więc przełączenie widoku nie przesuwa strony.
    <div className="relative min-h-66 flex-1">
      <div
        role="region"
        aria-label={`${title}: tabela`}
        tabIndex={0}
        className="absolute inset-0 overflow-auto rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <table className="w-full text-sm tabular-nums">
          <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
            <tr>
              {table.columns.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={cn("px-3 py-2 font-medium", index === 0 ? "text-left" : "text-right")}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {table.rows.map(([name, ...values]) => (
              <tr key={name}>
                <th scope="row" className="px-3 py-1.5 text-left font-normal whitespace-nowrap">
                  {name}
                </th>
                {values.map((value, index) => (
                  <td key={table.columns[index + 1]} className="px-3 py-1.5 text-right">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatList({ stats }: { stats: readonly Stat[] }) {
  return (
    <dl className="mb-4 grid grid-cols-3 gap-x-3">
      {stats.map(({ label, value, note }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-lg leading-tight font-semibold tabular-nums">{value}</dd>
          {note && <dd className="mt-0.5 text-xs text-muted-foreground tabular-nums">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Karta z wykresem: liczby na górze, wykres lub tabela, pod spodem objaśnienie i akcje. */
export function ChartCard({
  title,
  description,
  action,
  stats,
  table,
  footer,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  stats?: readonly Stat[];
  /** Bez tabeli (np. w pustym stanie) przełącznik widoku się nie pojawia. */
  table?: ChartTable;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const showTable = asTable && table !== undefined;
  const toggleLabel = showTable ? "Pokaż wykres" : "Pokaż dane w tabeli";

  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col rounded-xl border bg-card p-4", className)}>
      <div className="mb-3 flex flex-wrap items-start gap-x-2 gap-y-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{description}</p>}
        </div>
        {action && <div className="max-lg:order-last max-lg:w-full">{action}</div>}
        {table && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${toggleLabel}: ${title}`}
            title={toggleLabel}
            className="pointer-coarse:-mt-2 pointer-coarse:-mr-2"
            onClick={() => setAsTable(!asTable)}
          >
            {showTable ? <ChartNoAxesCombined aria-hidden /> : <Table2 aria-hidden />}
          </Button>
        )}
      </div>
      {stats && <StatList stats={stats} />}
      <div className="flex flex-1 flex-col">
        {showTable ? <DataTable title={title} table={table} /> : children}
      </div>
      {footer}
    </section>
  );
}
