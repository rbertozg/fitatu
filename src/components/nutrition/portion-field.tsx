"use client";

import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { convertDraft, formatGrams, gramsFromDraft, type PortionDraft, type PortionUnit, type Serving } from "./portion";
import { Segmented } from "./segmented";

const QUICK_AMOUNTS: Record<PortionUnit, readonly string[]> = {
  gram: ["50", "100", "150", "200"],
  serving: ["0,5", "1", "2", "3"],
};

/** Ilość w gramach albo w mierze domowej, z gotowymi wartościami do stuknięcia. */
export function PortionField({
  serving, draft, onChange, inputRef,
}: {
  serving: Serving;
  draft: PortionDraft;
  onChange: (draft: PortionDraft) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const { servingName, servingGrams } = serving;
  const invalid = draft.text !== "" && gramsFromDraft(serving, draft) === null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Input
          ref={inputRef}
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={draft.unit === "serving" ? `Ilość: ${servingName}` : "Gramatura"}
          aria-invalid={invalid}
          value={draft.text}
          onChange={(event) => onChange({ ...draft, text: event.target.value })}
          onFocus={(event) => event.target.select()}
          className="w-20 shrink-0 text-right tabular-nums"
        />
        {servingName !== null && servingGrams !== null ? (
          <Segmented<PortionUnit>
            label="Jednostka"
            options={[
              { value: "gram", label: "gramy" },
              { value: "serving", label: `${servingName} (${formatGrams(servingGrams)})` },
            ]}
            value={draft.unit}
            onChange={(unit) => onChange(convertDraft(serving, draft, unit))}
          />
        ) : (
          <span className="text-muted-foreground">g</span>
        )}
      </div>
      <div role="group" aria-label="Gotowe ilości" className="flex gap-1.5">
        {QUICK_AMOUNTS[draft.unit].map((text) => (
          <Button
            key={text}
            variant="outline"
            size="sm"
            aria-label={draft.unit === "serving" ? `Ustaw ${text} × ${servingName}` : `Ustaw ${text} g`}
            className="min-w-0 flex-1 px-1 tabular-nums"
            onClick={() => onChange({ ...draft, text })}
          >
            {text}
          </Button>
        ))}
      </div>
    </div>
  );
}
