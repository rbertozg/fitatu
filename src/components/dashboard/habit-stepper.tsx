"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { habitStep } from "@/components/habits/habit-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber, parseDecimal } from "@/lib/format";

export function HabitStepper({ name, value, target, onSave }: {
  name: string;
  value: number;
  target: number;
  onSave: (value: number, onError?: () => void) => void;
}) {
  // `null` = pole pokazuje zapisaną wartość, tekst = trwa wpisywanie.
  const [draft, setDraft] = useState<string | null>(null);
  const step = habitStep(target);
  const change = (direction: 1 | -1) => onSave(Math.max(0, Number((value + direction * step).toFixed(2))));

  function commit() {
    if (draft === null) return;
    const parsed = draft.trim() === "" ? 0 : parseDecimal(draft);
    if (parsed === null || parsed < 0) {
      toast.error(`${name}: podaj liczbę, np. 7,5.`);
      return;
    }
    setDraft(null);
    // Nieudany zapis oddaje wpisaną wartość, żeby nie trzeba było jej powtarzać.
    if (parsed !== value) onSave(parsed, () => setDraft(draft));
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="icon"
        className="max-sm:hidden"
        aria-label={`${name}: odejmij ${formatNumber(step, 2)}`}
        disabled={value <= 0}
        onClick={() => change(-1)}
      >
        <Minus aria-hidden />
      </Button>
      <Input
        aria-label={name}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        className="w-18 text-center tabular-nums"
        value={draft ?? formatNumber(value, 2)}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") setDraft(null);
        }}
      />
      <Button
        variant="outline"
        size="icon"
        aria-label={`${name}: dodaj ${formatNumber(step, 2)}`}
        onClick={() => change(1)}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  );
}
