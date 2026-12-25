"use client";

import { useSyncExternalStore } from "react";
import type { MacroKind } from "@/components/shared/macro-bar";
import type { Goals } from "@/lib/daily-summary";
import type { Macros } from "@/lib/fitness";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Segmented } from "./segmented";

type Mode = "eaten" | "remaining";

const STORAGE_KEY = "pulse:diet-summary";
const CHANGE_EVENT = "pulse:diet-summary-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Gdy przeglądarka blokuje pamięć strony, wybór obowiązuje do jej zamknięcia. */
let unsavedMode: Mode = "eaten";

function readMode(): Mode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "remaining" ? "remaining" : "eaten";
  } catch {
    return unsavedMode;
  }
}

function saveMode(mode: Mode) {
  unsavedMode = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Zostaje `unsavedMode`.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const BAR_COLOR: Record<MacroKind, string> = {
  kcal: "bg-heat-3",
  protein: "bg-protein",
  carbs: "bg-carbs",
  fat: "bg-fat",
};

/** Po przekroczeniu celu pasek jest pełny, a kreska pokazuje, gdzie był cel. */
function GoalBar({ kind, label, value, target, unit }: {
  kind: MacroKind;
  label: string;
  value: number;
  target: number;
  unit: string;
}) {
  const percent = target > 0 ? (value / target) * 100 : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(percent))}
      aria-valuetext={`${formatNumber(value)} z ${formatNumber(target)} ${unit}`}
      className="relative h-2 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full transition-[width]", BAR_COLOR[kind])}
        style={{ width: `${Math.min(100, percent)}%` }}
      />
      {percent > 101 && (
        <div className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `${10_000 / percent}%` }} />
      )}
    </div>
  );
}

function MacroGoal({ kind, label, value, target, mode }: {
  kind: MacroKind;
  label: string;
  value: number;
  target: number;
  mode: Mode;
}) {
  const left = Math.round(target) - Math.round(value);
  return (
    <div className="min-w-0 space-y-1">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-sm text-muted-foreground tabular-nums">
        {mode === "eaten" ? (
          <>
            <span className="font-medium text-foreground">{formatNumber(value)}</span>
            {` / ${formatNumber(target)} g`}
          </>
        ) : (
          <>
            <span className="font-medium text-foreground">{formatNumber(Math.abs(left))} g</span>
            {left < 0 && " ponad"}
          </>
        )}
      </p>
      <GoalBar kind={kind} label={label} value={value} target={target} unit="g" />
    </div>
  );
}

/** Druga linijka przy kaloriach: to, czego nie mówi główna liczba. */
function kcalNote(left: number, kcal: number, goals: Goals, mode: Mode, eatenLabel: string): string {
  const { dailyKcalTarget, kcalTolerance } = goals;
  if (kcal > 0 && Math.abs(left) <= kcalTolerance) return `W celu (±${formatNumber(kcalTolerance)} kcal)`;
  if (mode === "remaining") return `${eatenLabel} ${formatNumber(kcal)} z ${formatNumber(dailyKcalTarget)} kcal`;
  return left >= 0 ? `Pozostało ${formatNumber(left)} kcal` : `${formatNumber(-left)} kcal ponad cel`;
}

/** Cele obowiązujące w oglądanym dniu, nie dzisiejsze. */
export function DaySummary({ totals, goals, planned }: {
  totals: Macros;
  goals: Goals;
  /** Dzień w przyszłości: wpisy są planem, a nie tym, co zjedzone. */
  planned: boolean;
}) {
  const eatenLabel = planned ? "W planie" : "Zjedzone";
  const mode = useSyncExternalStore<Mode>(subscribe, readMode, () => "eaten");
  const target = goals.dailyKcalTarget;
  const left = target - Math.round(totals.kcal);

  return (
    <section aria-label="Podsumowanie dnia" className="@container rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          <span className="text-2xl font-semibold text-foreground">
            {formatNumber(mode === "eaten" ? totals.kcal : Math.abs(left))}
          </span>{" "}
          {mode === "eaten" ? `/ ${formatNumber(target)} kcal` : left < 0 ? "kcal ponad" : "kcal zostało"}
        </p>
        <Segmented<Mode>
          label="Co pokazać w podsumowaniu"
          options={[
            { value: "eaten", label: eatenLabel },
            { value: "remaining", label: "Pozostało" },
          ]}
          value={mode}
          onChange={saveMode}
        />
      </div>
      <div className="mt-3 grid gap-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @2xl:items-end @2xl:gap-6">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground tabular-nums">
            {kcalNote(left, totals.kcal, goals, mode, eatenLabel)}
          </p>
          <GoalBar kind="kcal" label="Kalorie" value={totals.kcal} target={target} unit="kcal" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MacroGoal kind="protein" label="Białko" value={totals.proteinG} target={goals.proteinTargetG} mode={mode} />
          <MacroGoal kind="carbs" label="Węglowodany" value={totals.carbsG} target={goals.carbsTargetG} mode={mode} />
          <MacroGoal kind="fat" label="Tłuszcz" value={totals.fatG} target={goals.fatTargetG} mode={mode} />
        </div>
      </div>
    </section>
  );
}
