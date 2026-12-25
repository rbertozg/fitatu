"use client";

import type { KeyboardEvent } from "react";
import { Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SetValues } from "@/lib/workout-queries";
import { parseReps, parseWeight, setInputId, type SetDraft, type SetField } from "./set-draft";
import { formatSet } from "./workout-format";

export interface SetRowActions {
  onChange: (patch: Partial<SetDraft>) => void;
  onCommit: () => void;
  onToggle: () => void;
  onToggleWarmup: () => void;
  /** Enter: z ciężaru do powtórzeń, z powtórzeń zalicza serię. */
  onEnter: (field: SetField) => void;
  onMoveFocus: (field: SetField, offset: 1 | -1) => void;
  onUsePrevious: (values: SetValues) => void;
  onRemove: () => void;
}

export function SetRow({
  setId, exerciseName, number, draft, previous, repsHint, removing, canRemove, actions,
}: {
  setId: string;
  exerciseName: string;
  /** Numer serii roboczej; dla rozgrzewki bez znaczenia. */
  number: number;
  draft: SetDraft;
  previous: SetValues | null;
  repsHint: string;
  /** Tryb usuwania na telefonie: zamiast „zrobione” jest kosz. */
  removing: boolean;
  /** Ostatniej serii nie usuwa się osobno, tylko z całym ćwiczeniem. */
  canRemove: boolean;
  actions: SetRowActions;
}) {
  const { completed, isWarmup } = draft;
  const reps = parseReps(draft.reps);
  const label = `${exerciseName}, ${isWarmup ? "rozgrzewka" : `seria ${number}`}`;

  const fieldProps = (field: SetField) => ({
    id: setInputId(setId, field),
    autoComplete: "off",
    value: draft[field],
    className: "px-1 text-center @max-xs:px-0.5",
    onFocus: (event: { target: HTMLInputElement }) => event.target.select(),
    onBlur: actions.onCommit,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter") actions.onEnter(field);
      else if (event.key === "ArrowDown") actions.onMoveFocus(field, 1);
      else if (event.key === "ArrowUp") actions.onMoveFocus(field, -1);
      else return;
      event.preventDefault();
    },
  });

  return (
    <tr className={cn("border-t border-border/60", completed && "bg-heat-1/40")}>
      <td className="py-1 text-center">
        <Button
          variant="ghost"
          size="icon"
          title={isWarmup ? "Rozgrzewka. Zmień na serię roboczą" : "Zmień na rozgrzewkę"}
          aria-label={`${label}. Zmień na ${isWarmup ? "serię roboczą" : "rozgrzewkę"}`}
          className={cn("tabular-nums", isWarmup ? "text-carbs hover:text-carbs" : "text-muted-foreground")}
          onClick={actions.onToggleWarmup}
        >
          {isWarmup ? "R" : number}
        </Button>
      </td>
      <td className="py-1 text-center text-xs leading-tight text-muted-foreground @md:text-sm">
        {isWarmup ? (
          "rozgrzewka"
        ) : previous ? (
          <button
            type="button"
            title="Wpisz ten wynik"
            aria-label={`${label}: wpisz poprzedni wynik ${formatSet(previous)}`}
            className="min-h-8 w-full rounded-md px-1 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
            onClick={() => actions.onUsePrevious(previous)}
          >
            {formatSet(previous)}
          </button>
        ) : (
          "brak"
        )}
      </td>
      <td className="px-1 py-1">
        <Input
          {...fieldProps("weight")}
          inputMode="decimal"
          enterKeyHint="next"
          placeholder="0"
          aria-label={`${label}: ciężar w kg`}
          aria-invalid={parseWeight(draft.weight) === null || undefined}
          onChange={(event) => actions.onChange({ weight: event.target.value })}
        />
      </td>
      <td className="px-1 py-1">
        <Input
          {...fieldProps("reps")}
          inputMode="numeric"
          enterKeyHint="done"
          placeholder={repsHint}
          aria-label={`${label}: powtórzenia`}
          aria-invalid={reps === null || (completed && reps === 0) || undefined}
          onChange={(event) => actions.onChange({ reps: event.target.value })}
        />
      </td>
      <td className={cn("py-1 pr-1 text-center", removing && "@max-md:hidden")}>
        <Button
          variant={completed ? "default" : "outline"}
          size="icon"
          aria-pressed={completed}
          aria-label={`${label}: zrobiona`}
          className={cn("w-full max-w-14", !completed && "border-input! text-muted-foreground")}
          onClick={actions.onToggle}
        >
          <Check aria-hidden className="size-5" />
        </Button>
      </td>
      <td className={cn("py-1 text-center", !removing && "@max-md:hidden")}>
        {canRemove && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Usuń: ${label}`}
            className="text-muted-foreground"
            onClick={actions.onRemove}
          >
            <Trash2 aria-hidden className="@md:hidden" />
            <X aria-hidden className="hidden @md:block" />
          </Button>
        )}
      </td>
    </tr>
  );
}
