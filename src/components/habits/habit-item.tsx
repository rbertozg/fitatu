"use client";

import type { ReactNode } from "react";
import { Archive, ArchiveRestore, ArrowDownUp, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SettingsValues } from "@/lib/daily-summary";
import { formatDayShort, WEEKDAYS_SHORT } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { HabitRow } from "@/lib/progress-queries";
import { cn } from "@/lib/utils";
import { HabitIcon } from "./habit-icon";
import { isAutoHabit } from "./habit-types";

/** Wspólne kolumny wierszy i nagłówka; poniżej `lg` wiersz układa się w listę. */
export const HABIT_COLUMNS = "lg:grid lg:grid-cols-[minmax(0,1fr)_9rem_8rem_5rem_5rem_8rem]";

/** `null`, gdy nawyk po prostu się odhacza i nie ma czego mierzyć. */
function describeTarget(habit: HabitRow, settings: SettingsValues): string | null {
  switch (habit.type) {
    case "auto_kcal":
      return `${formatNumber(settings.dailyKcalTarget)} ± ${formatNumber(settings.kcalTolerance)} kcal`;
    case "auto_protein":
      return `od ${formatNumber(settings.proteinTargetG * 0.9)} g`;
    case "number":
      return `${formatNumber(habit.targetValue, 2)}${habit.unit ? ` ${habit.unit}` : ""}`;
    default:
      return null;
  }
}

function describeDays(activeDays: readonly number[]): string {
  if (activeDays.length === 7) return "codziennie";
  if (activeDays.join() === "1,2,3,4,5") return "dni robocze";
  if (activeDays.join() === "6,7") return "weekend";
  return activeDays.map((day) => WEEKDAYS_SHORT[day - 1]).join(", ");
}

/** Komórka tabeli na desktopie, a na wąskim ekranie „etykieta wartość” w jednej linii. */
function Cell({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>
      {label && <span className="text-muted-foreground lg:sr-only">{label} </span>}
      {children}
    </span>
  );
}

/** Stuknięcie w wiersz otwiera edycję; pozostałe akcje są w menu „…”. */
export function HabitItem({
  habit,
  settings,
  disabled,
  reorderControls,
  onEdit,
  onReorder,
  onArchive,
  onDelete,
}: {
  habit: HabitRow;
  settings: SettingsValues;
  disabled: boolean;
  /** Przyciski kolejności zamiast menu, gdy trwa układanie listy. */
  reorderControls?: ReactNode;
  onEdit: () => void;
  onReorder: () => void;
  onArchive: (archived: boolean) => void;
  onDelete: () => void;
}) {
  const { archivedDate, stats } = habit;
  const isArchived = archivedDate !== null;
  const editable = !isArchived && !reorderControls;
  const target = describeTarget(habit, settings);
  const rate = stats.recentDue > 0 ? Math.round((stats.recentDone / stats.recentDue) * 100) : null;

  return (
    <li className={cn("relative flex items-center gap-2 py-2.5 pr-2 pl-4 text-sm lg:py-1.5", editable && "hover:bg-muted/40")}>
      <div className={cn("min-w-0 flex-1 items-center gap-x-4", HABIT_COLUMNS)}>
        <div className="flex items-center gap-3">
          <HabitIcon name={habit.icon} className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            {editable ? (
              <button
                type="button"
                className="mr-2 text-left font-medium break-words outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                onClick={onEdit}
              >
                {habit.name}
                <span className="sr-only">, edytuj</span>
              </button>
            ) : (
              <span className="mr-2 font-medium break-words">{habit.name}</span>
            )}
            {isAutoHabit(habit.type) && (
              <span className="rounded border px-1.5 text-xs whitespace-nowrap text-muted-foreground">
                liczy się sam
              </span>
            )}
            {isArchived && (
              <p className="text-xs text-muted-foreground">
                w archiwum od {formatDayShort(archivedDate)} {archivedDate.slice(0, 4)}
              </p>
            )}
          </div>
        </div>
        <div className={cn("mt-0.5 flex flex-wrap gap-x-3 pl-7 text-muted-foreground lg:contents", reorderControls && "max-lg:hidden")}>
          <Cell className={target ? "lg:text-foreground" : "max-lg:hidden"}>{target ?? "–"}</Cell>
          <Cell>{describeDays(habit.activeDays)}</Cell>
        </div>
        <div className={cn("mt-1 flex flex-wrap gap-x-4 pl-7 text-xs lg:contents", reorderControls && "max-lg:hidden")}>
          <Cell label="Seria" className="lg:text-right lg:text-sm">{isArchived ? "–" : stats.current}</Cell>
          <Cell label="Najlepsza" className="lg:text-right lg:text-sm">{stats.longest}</Cell>
          <Cell label="30 dni" className="lg:text-right lg:text-sm">
            {rate === null ? (
              "–"
            ) : (
              <>
                {rate}%{" "}
                <span className="text-muted-foreground">
                  ({stats.recentDone} z {stats.recentDue})
                </span>
              </>
            )}
          </Cell>
        </div>
      </div>

      {reorderControls ?? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10"
                aria-label={`Akcje: ${habit.name}`}
              />
            }
          >
            <Ellipsis aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {isArchived ? (
              <DropdownMenuItem disabled={disabled} onClick={() => onArchive(false)}>
                <ArchiveRestore aria-hidden />
                Przywróć
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil aria-hidden />
                  Edytuj
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onReorder}>
                  <ArrowDownUp aria-hidden />
                  Zmień kolejność
                </DropdownMenuItem>
                <DropdownMenuItem disabled={disabled} onClick={() => onArchive(true)}>
                  <Archive aria-hidden />
                  Archiwizuj
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2 aria-hidden />
              Usuń z historią…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}
