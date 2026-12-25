"use client";

import { useState } from "react";
import { Scale } from "lucide-react";
import { toast } from "sonner";
import { saveBodyWeight } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import type { LatestWeight } from "@/lib/dashboard-queries";
import { addDays, formatDayShort, type DateString } from "@/lib/date";
import { formatNumber, parseDecimal } from "@/lib/format";

function whenLabel(date: DateString, today: DateString): string {
  if (date === today) return "dziś";
  return date === addDays(today, -1) ? "wczoraj" : formatDayShort(date);
}

/** Poranne ważenie bez przechodzenia do innego widoku. */
export function WeightRow({ today, latest }: { today: DateString; latest: LatestWeight | null }) {
  const { pending, run } = useAction();
  const [draft, setDraft] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const weightKg = parseDecimal(draft);
    if (weightKg === null) {
      toast.error("Podaj masę ciała, np. 82,4.");
      return;
    }
    run(() => saveBodyWeight({ date: today, weightKg }), {
      success: `Zapisano ${formatNumber(weightKg, 1)} kg`,
      onSuccess: () => setDraft(""),
    });
  }

  return (
    <form id="masa-ciala" onSubmit={submit} className="flex min-h-13 scroll-mt-20 items-center gap-3 text-sm">
      <Scale className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <label htmlFor="today-weight" className="min-w-0 flex-1">
        Masa ciała
        <span className="block text-xs text-muted-foreground tabular-nums">
          {latest ? `${formatNumber(latest.weightKg, 1)} kg, ${whenLabel(latest.date, today)}` : "brak pomiarów"}
        </span>
      </label>
      <Input
        id="today-weight"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="kg"
        className="w-18 text-center tabular-nums"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <Button type="submit" variant="outline" disabled={pending || draft.trim() === ""}>
        Zapisz
      </Button>
    </form>
  );
}
