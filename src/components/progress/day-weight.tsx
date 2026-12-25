"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteBodyWeight, saveBodyWeight } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import type { DateString } from "@/lib/date";
import { formatNumber, parseDecimal } from "@/lib/format";

/** Pomiar masy ciała z wybranego dnia. Przy zmianie dnia montuj z nowym `key`. */
export function DayWeight({ date, weightKg }: { date: DateString; weightKg: number | null }) {
  const { pending, run } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? (weightKg === null ? "" : formatNumber(weightKg, 2));
  const parsed = parseDecimal(text);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (parsed === null) {
      toast.error("Podaj masę ciała, np. 82,5.");
      return;
    }
    run(() => saveBodyWeight({ date, weightKg: parsed }), {
      success: "Zapisano masę ciała",
      onSuccess: () => setDraft(null),
    });
  }

  function remove(previous: number) {
    run(() => deleteBodyWeight(date), {
      success: "Usunięto pomiar",
      undo: () => saveBodyWeight({ date, weightKg: previous }),
      onSuccess: () => setDraft(null),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label htmlFor="day-weight" className="mr-auto font-medium">
        Masa ciała
      </label>
      <Input
        id="day-weight"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="82,5"
        className="w-20 text-right tabular-nums"
        value={text}
        onChange={(event) => setDraft(event.target.value)}
      />
      <span className="text-muted-foreground">kg</span>
      {parsed !== weightKg || weightKg === null ? (
        <Button type="submit" disabled={pending || text.trim() === ""}>
          Zapisz
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={pending}
          aria-label="Usuń pomiar masy ciała"
          onClick={() => remove(weightKg)}
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </form>
  );
}
