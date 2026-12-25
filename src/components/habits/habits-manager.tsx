"use client";

import { useOptimistic, useState } from "react";
import { ArrowDown, ArrowDownUp, ArrowUp, ListChecks, Plus } from "lucide-react";
import { deleteHabit, moveHabit, setHabitArchived } from "@/actions/habits";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import type { SettingsValues } from "@/lib/daily-summary";
import { plural } from "@/lib/format";
import type { HabitRow } from "@/lib/progress-queries";
import { cn } from "@/lib/utils";
import { HabitDialog } from "./habit-dialog";
import { HABIT_COLUMNS, HabitItem } from "./habit-item";

type Direction = "up" | "down";

function moveInList(list: readonly HabitRow[], { id, direction }: { id: string; direction: Direction }) {
  const from = list.findIndex((habit) => habit.id === id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from === -1 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

function describeDeletion({ logCount }: HabitRow): string {
  const loss =
    logCount > 0
      ? `Stracisz całą historię: ${logCount} ${plural(logCount, "zapisany dzień", "zapisane dni", "zapisanych dni")}.`
      : "Nawyk zniknie też z poprzednich dni w kalendarzu.";
  return `${loss} Tego nie da się cofnąć. Żeby zachować historię, wybierz archiwizację.`;
}

export function HabitsManager({
  habits,
  settings,
}: {
  habits: readonly HabitRow[];
  settings: SettingsValues;
}) {
  const { pending, run } = useAction();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  // Zostaje po zamknięciu, żeby treść nie znikała w trakcie animacji.
  const [target, setTarget] = useState<HabitRow | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [reordering, setReordering] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [active, applyMove] = useOptimistic(
    habits.filter((habit) => habit.archivedDate === null) as readonly HabitRow[],
    moveInList,
  );
  const archived = habits.filter((habit) => habit.archivedDate !== null);

  function openDialog(kind: "edit" | "delete", habit: HabitRow | null) {
    setTarget(habit);
    setFormKey((key) => key + 1);
    setDialog(kind);
  }

  function move(id: string, direction: Direction, button: HTMLButtonElement) {
    run(() => {
      applyMove({ id, direction });
      return moveHabit(id, direction);
    });
    // Przestawienie wiersza w DOM gubi fokus, a kolejne kliknięcia mają iść w ten sam przycisk.
    requestAnimationFrame(() => button.focus());
  }

  function archive(habit: HabitRow, next: boolean) {
    run(() => setHabitArchived(habit.id, next), {
      success: next ? "Przeniesiono do archiwum" : "Przywrócono nawyk",
      // Przywrócenie z archiwum gubi dawną datę, więc cofnąć da się tylko archiwizację.
      undo: next ? () => setHabitArchived(habit.id, false) : undefined,
    });
  }

  const renderItem = (habit: HabitRow, reorderControls?: React.ReactNode) => (
    <HabitItem
      key={habit.id}
      habit={habit}
      settings={settings}
      disabled={pending}
      reorderControls={reorderControls}
      onEdit={() => openDialog("edit", habit)}
      onReorder={() => setReordering(true)}
      onArchive={(next) => archive(habit, next)}
      onDelete={() => openDialog("delete", habit)}
    />
  );

  return (
    <section aria-labelledby="habits-title" className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 p-4">
        <div className="mr-auto min-w-0">
          <h2 id="habits-title" className="font-semibold">Nawyki</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {reordering
              ? "Ułóż listę strzałkami. Zmiany zapisują się od razu."
              : "Wybierz nawyk, aby go zmienić. Dni pominięte nie psują serii ani wyniku."}
          </p>
        </div>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
          {reordering ? (
            <Button onClick={() => setReordering(false)}>Gotowe</Button>
          ) : (
            <>
              {active.length > 1 && (
                <Button variant="outline" onClick={() => setReordering(true)}>
                  <ArrowDownUp aria-hidden />
                  Kolejność
                </Button>
              )}
              <Button onClick={() => openDialog("edit", null)}>
                <Plus aria-hidden />
                Dodaj nawyk
              </Button>
            </>
          )}
        </div>
      </div>

      {active.length === 0 ? (
        <div className="border-t">
          <EmptyState
            icon={ListChecks}
            title="Nie masz aktywnych nawyków"
            description={"Zacznij od jednego lub dwóch, np. 2,5\u00a0l wody albo 8\u00a0000 kroków. Kalorie, białko i trening mogą zaliczać się same."}
          >
            <Button variant="outline" onClick={() => openDialog("edit", null)}>
              Dodaj pierwszy nawyk
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div
            aria-hidden
            className="hidden border-y py-2 pr-2 pl-4 text-xs font-medium text-muted-foreground lg:flex lg:gap-2"
          >
            <div className={cn("flex-1 gap-x-4", HABIT_COLUMNS)}>
              <span>Nawyk</span>
              <span>Cel</span>
              <span>Dni</span>
              <span className="text-right">Seria</span>
              <span className="text-right">Najlepsza</span>
              <span className="text-right">Ostatnie 30 dni</span>
            </div>
            <span className={reordering ? "w-[4.25rem]" : "w-8"} />
          </div>
          <ul className="divide-y max-lg:border-t">
            {active.map((habit, index) =>
              renderItem(
                habit,
                reordering ? (
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Przesuń wyżej: ${habit.name}`}
                      aria-disabled={index === 0}
                      className="aria-disabled:opacity-40"
                      onClick={(event) => index > 0 && move(habit.id, "up", event.currentTarget)}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Przesuń niżej: ${habit.name}`}
                      aria-disabled={index === active.length - 1}
                      className="aria-disabled:opacity-40"
                      onClick={(event) => index < active.length - 1 && move(habit.id, "down", event.currentTarget)}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                  </div>
                ) : undefined,
              ),
            )}
          </ul>
        </>
      )}

      {archived.length > 0 && !reordering && (
        <div className="border-t">
          <div className="px-2 py-2">
            <Button variant="ghost" aria-expanded={showArchived} onClick={() => setShowArchived(!showArchived)}>
              {showArchived ? "Ukryj archiwum" : "Pokaż archiwum"} ({archived.length})
            </Button>
          </div>
          {showArchived && (
            <>
              <ul className="divide-y border-t">{archived.map((habit) => renderItem(habit))}</ul>
              <p className="border-t px-4 py-3 text-xs text-muted-foreground">
                Po przywróceniu dni spędzone w archiwum są oznaczone jako pominięte, więc nie przerywają serii.
              </p>
            </>
          )}
        </div>
      )}

      <HabitDialog key={formKey} open={dialog === "edit"} habit={target} onClose={() => setDialog(null)} />
      {target && (
        <ConfirmDialog
          open={dialog === "delete"}
          onOpenChange={(open) => !open && setDialog(null)}
          title={`Usunąć „${target.name}” z całą historią?`}
          description={describeDeletion(target)}
          confirmLabel="Usuń na stałe"
          onConfirm={() => run(() => deleteHabit(target.id), { success: "Usunięto nawyk" })}
        />
      )}
    </section>
  );
}
