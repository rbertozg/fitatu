"use client";

import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "@/lib/utils";

/** Wybór jednej z kilku krótkich opcji; strzałki przechodzą między nimi. */
export function Segmented<T extends string>({
  label, options, value, onChange, className,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const selected = options.find((option) => option.value === next[0]);
        // Ponowne naciśnięcie odznaczyłoby opcję, a jedna musi być wybrana.
        if (selected) onChange(selected.value);
      }}
      className={cn("flex min-w-0 gap-0.5 rounded-lg border bg-background p-0.5", className)}
    >
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          className="h-7 min-w-0 flex-auto truncate rounded-md border border-transparent px-1.5 text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-pressed:border-heat-3 data-pressed:bg-heat-1/50 data-pressed:font-medium data-pressed:text-foreground pointer-coarse:h-10"
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
