"use client";

import { useState } from "react";
import { Moon } from "lucide-react";
import { setRestDay } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { isDateString, type DateString } from "@/lib/date";

export function RestDayForm({ today, restDates }: { today: DateString; restDates: DateString[] }) {
  const { pending, run } = useAction();
  const [date, setDate] = useState(today);
  const valid = isDateString(date) && date <= today;
  const marked = restDates.includes(date);

  return (
    <form
      className="rounded-xl border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        run(() => setRestDay({ date, isRestDay: !marked }), {
          success: marked ? "Cofnięto dzień regeneracji." : "Oznaczono dzień regeneracji.",
        });
      }}
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Moon className="size-4 text-chart-2" aria-hidden />
        Dzień regeneracji
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {marked ? "Ten dzień jest już oznaczony." : "Zalicza nawyk treningowy bez treningu."}
      </p>
      <Label htmlFor="rest-date" className="sr-only">
        Data
      </Label>
      <div className="mt-3 flex gap-2 lg:flex-col">
        <Input
          id="rest-date"
          type="date"
          required
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={pending || !valid}>
          {marked ? "Cofnij" : "Oznacz"}
        </Button>
      </div>
    </form>
  );
}
