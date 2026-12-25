"use client";

import { useState } from "react";
import { saveSettings } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import type { SettingsValues } from "@/lib/daily-summary";
import { formatNumber, parseDecimal } from "@/lib/format";

type NumberField = Exclude<keyof SettingsValues, "displayName">;

interface Field {
  name: NumberField;
  label: string;
  unit?: string;
  hint?: string;
}

const GOALS: readonly Field[] = [
  { name: "dailyKcalTarget", label: "Kalorie", unit: "kcal" },
  { name: "kcalTolerance", label: "Tolerancja", unit: "kcal", hint: "Tyle możesz odejść od celu w górę lub w dół." },
  { name: "proteinTargetG", label: "Białko", unit: "g", hint: "Nawyk zalicza się od 90% celu." },
  { name: "carbsTargetG", label: "Węglowodany", unit: "g" },
  { name: "fatTargetG", label: "Tłuszcz", unit: "g" },
  { name: "weeklyWorkoutTarget", label: "Treningi w tygodniu" },
];

export function SettingsForm({ settings }: { settings: SettingsValues }) {
  const { pending, run } = useAction();
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [numbers, setNumbers] = useState<Record<NumberField, string>>({
    dailyKcalTarget: String(settings.dailyKcalTarget),
    kcalTolerance: String(settings.kcalTolerance),
    proteinTargetG: String(settings.proteinTargetG),
    carbsTargetG: String(settings.carbsTargetG),
    fatTargetG: String(settings.fatTargetG),
    weeklyWorkoutTarget: String(settings.weeklyWorkoutTarget),
  });
  const [invalid, setInvalid] = useState<NumberField | null>(null);

  const value = (name: NumberField) => parseDecimal(numbers[name]) ?? 0;
  const macroKcal = value("proteinTargetG") * 4 + value("carbsTargetG") * 4 + value("fatTargetG") * 9;
  const difference = Math.round(macroKcal - value("dailyKcalTarget"));
  const matches = Math.abs(difference) <= value("kcalTolerance");
  const fittingCarbs = Math.round(value("carbsTargetG") - difference / 4);

  const setNumber = (name: NumberField, text: string) => {
    setNumbers((current) => ({ ...current, [name]: text }));
    if (invalid === name) setInvalid(null);
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const wrong = GOALS.find(({ name }) => parseDecimal(numbers[name]) === null);
    setInvalid(wrong?.name ?? null);
    if (wrong) {
      document.getElementById(wrong.name)?.focus();
      return;
    }
    run(
      () =>
        saveSettings({
          displayName,
          dailyKcalTarget: value("dailyKcalTarget"),
          kcalTolerance: value("kcalTolerance"),
          proteinTargetG: value("proteinTargetG"),
          carbsTargetG: value("carbsTargetG"),
          fatTargetG: value("fatTargetG"),
          weeklyWorkoutTarget: value("weeklyWorkoutTarget"),
        }),
      { success: "Zapisano. Nowe cele obowiązują od dziś." },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Cele</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Zmiana działa od dziś. Wcześniejsze dni, serie i heatmapa zostają bez zmian.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {GOALS.map(({ name, label, unit, hint }) => {
          const describedBy = [hint && `${name}-hint`, invalid === name && `${name}-error`].filter(Boolean).join(" ");
          return (
            <div key={name} className="space-y-1.5">
              <Label htmlFor={name}>{unit ? `${label} (${unit})` : label}</Label>
              <Input
                id={name}
                inputMode="numeric"
                autoComplete="off"
                className="tabular-nums"
                aria-invalid={invalid === name}
                aria-describedby={describedBy || undefined}
                value={numbers[name]}
                onChange={(event) => setNumber(name, event.target.value)}
              />
              {invalid === name && (
                <p id={`${name}-error`} role="alert" className="text-xs text-destructive">
                  Podaj liczbę całkowitą, np. 150.
                </p>
              )}
              {hint && (
                <p id={`${name}-hint`} className="text-xs text-muted-foreground">
                  {hint}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-muted/50 px-3 py-2 text-sm tabular-nums" role="status">
        <span>
          Makro daje razem {formatNumber(macroKcal)} kcal
          {matches
            ? ", czyli zgadza się z celem."
            : `, o ${formatNumber(Math.abs(difference))} kcal ${difference > 0 ? "więcej" : "mniej"} niż cel.`}
        </span>
        {!matches && fittingCarbs > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => setNumber("carbsTargetG", String(fittingCarbs))}>
            Ustaw węglowodany na {formatNumber(fittingCarbs)} g
          </Button>
        )}
      </div>
      <div className="mt-6 max-w-sm space-y-1.5 border-t pt-4">
        <Label htmlFor="displayName">Imię lub nazwa w menu</Label>
        <Input
          id="displayName"
          maxLength={60}
          autoComplete="nickname"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </div>
      <Button type="submit" size="lg" className="mt-4 max-sm:w-full" disabled={pending}>
        {pending ? "Zapisywanie…" : "Zapisz ustawienia"}
      </Button>
    </form>
  );
}
