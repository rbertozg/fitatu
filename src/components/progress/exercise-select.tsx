"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { plural } from "@/lib/format";
import type { ExerciseOption } from "@/lib/progress-queries";

/** Porównanie bez polskich znaków: „lezac” znajduje „leżąc”. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const matches = (text: string, query: string) => normalize(text).includes(normalize(query));

/** Lista ćwiczeń z wyszukiwaniem, najczęściej trenowane na górze. */
export function ExerciseSelect({
  options,
  value,
  onChange,
}: {
  options: readonly ExerciseOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <SelectPrimitive.FilterProvider filter={matches}>
      <Select
        items={options.map((option) => ({ value: option.id, label: option.name }))}
        value={value}
        onValueChange={(id) => id && onChange(id)}
      >
        <SelectTrigger aria-label="Ćwiczenie" className="w-full sm:w-72">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="end" className="min-w-72">
          <div className="sticky top-0 z-10 flex items-center gap-2 border-b bg-popover px-2.5">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <SelectPrimitive.Input
              aria-label="Szukaj ćwiczenia"
              placeholder="Szukaj ćwiczenia"
              className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground pointer-coarse:h-11 pointer-fine:md:text-sm"
            />
          </div>
          <SelectPrimitive.Empty className="px-2.5 text-sm text-muted-foreground">
            <p className="py-3">Brak ćwiczenia o tej nazwie wśród ukończonych treningów.</p>
          </SelectPrimitive.Empty>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id} label={option.name}>
              <span className="truncate">{option.name}</span>
              <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                {option.sessions} {plural(option.sessions, "trening", "treningi", "treningów")}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SelectPrimitive.FilterProvider>
  );
}
