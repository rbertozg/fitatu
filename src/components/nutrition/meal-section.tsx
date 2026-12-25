"use client";

import { useRef, useState } from "react";
import { BookmarkPlus, Copy, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteFoodLogs, restoreFoodLogs, updateFoodLog } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import type { DateString } from "@/lib/date";
import { sumMacros } from "@/lib/fitness";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { DiaryEntry } from "@/lib/nutrition-queries";
import { cn } from "@/lib/utils";
import { CopyDialog } from "./copy-dialog";
import { EntryDialog } from "./entry-dialog";
import { MacroLine } from "./macro-line";
import { isValidGrams, MAX_GRAMS, mealLabel, toInputValue } from "./meals";
import { SaveTemplateDialog } from "./save-template-dialog";
import { isPendingEntry } from "./use-add-food";

/** Szybka zmiana gramatury z klawiatury, tylko w szerokiej tabeli. */
function GramsInput({ entry, grams: savedGrams }: { entry: DiaryEntry; grams: number }) {
  const { run } = useAction();
  const saved = toInputValue(savedGrams);
  // Szkic obowiązuje, dopóki serwer nie odeśle nowej gramatury (bez mignięcia starej).
  const [draft, setDraft] = useState<{ text: string; base: number; failed?: boolean } | null>(null);
  const cancelled = useRef(false);
  const current = draft?.base === savedGrams ? draft : null;
  const text = current?.text ?? saved;

  function commit() {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    if (text === saved) return;
    const grams = parseDecimal(text);
    if (!isValidGrams(grams)) {
      toast.error(`Podaj gramaturę od 0,1 do ${formatNumber(MAX_GRAMS)} g.`);
      return;
    }
    if (grams === savedGrams) {
      setDraft(null);
      return;
    }
    run(() => updateFoodLog({ id: entry.id, mealType: entry.mealType, grams }), {
      // Wpisana wartość zostaje do ponowienia, ale wyraźnie jako niezapisana.
      onError: () => setDraft({ text, base: savedGrams, failed: true }),
    });
  }

  return (
    <Input
      inputMode="decimal"
      autoComplete="off"
      aria-label={`Gramatura: ${entry.productNameSnapshot}`}
      aria-invalid={current !== null && (current.failed || !isValidGrams(parseDecimal(text)))}
      value={text}
      onChange={(event) => setDraft({ text: event.target.value, base: savedGrams })}
      onFocus={(event) => event.target.select()}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          setDraft(null);
          event.currentTarget.blur();
        }
      }}
      className="text-right tabular-nums"
    />
  );
}

function EntryRow({
  entry, onEdit, onDelete,
}: {
  entry: DiaryEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const saving = isPendingEntry(entry);
  const macroCell = "hidden px-1.5 text-right text-muted-foreground tabular-nums @lg:table-cell";
  return (
    <tr className={cn("border-t hover:bg-muted/30", saving && "opacity-50")}>
      <td className="p-0">
        <button
          type="button"
          disabled={saving}
          onClick={onEdit}
          title="Edytuj wpis"
          className="flex min-h-10 w-full flex-col justify-center gap-0.5 py-1.5 pr-2 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-12"
        >
          <span className="max-w-full break-words">{entry.productNameSnapshot}</span>
          <MacroLine
            macros={entry}
            grams={entry.grams}
            showKcal={false}
            className="@lg:hidden"
          />
        </button>
      </td>
      <td className="hidden px-1 py-1 text-right text-muted-foreground @lg:table-cell">
        {entry.grams === null || saving ? (
          <span className="px-2.5 tabular-nums">
            {entry.grams === null ? "–" : formatNumber(entry.grams, 1)}
          </span>
        ) : (
          <GramsInput entry={entry} grams={entry.grams} />
        )}
      </td>
      <td className="px-1.5 text-right font-medium tabular-nums">{formatNumber(entry.kcal)}</td>
      <td className={macroCell}>{formatNumber(entry.proteinG, 1)}</td>
      <td className={macroCell}>{formatNumber(entry.carbsG, 1)}</td>
      <td className={macroCell}>{formatNumber(entry.fatG, 1)}</td>
      <td className="pr-1 text-right">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Usuń wpis: ${entry.productNameSnapshot}`}
          disabled={saving}
          className="text-muted-foreground hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 aria-hidden />
        </Button>
      </td>
    </tr>
  );
}

export function MealSection({
  date, today, mealType, entries, onAdd, onHide,
}: {
  date: DateString;
  today: DateString;
  mealType: MealType;
  entries: DiaryEntry[];
  onAdd: () => void;
  /** Chowa wpis od razu, zanim serwer potwierdzi usunięcie. */
  onHide: (id: string) => void;
}) {
  const { run } = useAction();
  const [dialog, setDialog] = useState<"copy" | "template" | null>(null);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const label = mealLabel(mealType);
  const canSave = entries.some((entry) => entry.productId !== null && entry.grams !== null);
  const macroCol = "hidden w-13 @lg:table-column";
  const macroHead = "hidden px-1.5 text-right font-normal @lg:table-cell";

  const remove = ({ id, productNameSnapshot }: DiaryEntry) =>
    run(
      () => {
        onHide(id);
        return deleteFoodLogs({ ids: [id] });
      },
      {
        success: `Usunięto: ${productNameSnapshot}`,
        undo: (logs) => restoreFoodLogs({ logs }),
      },
    );

  return (
    <section aria-label={label} className="@container overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-2 py-2 pr-2 pl-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          <h3 className="text-sm font-semibold">{label}</h3>
          {entries.length > 0 && <MacroLine macros={sumMacros(entries)} />}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Więcej: ${label}`}
                className="text-muted-foreground"
              />
            }
          >
            <MoreHorizontal aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => setDialog("copy")}>
              <Copy aria-hidden />
              Kopiuj z innego dnia
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canSave} onClick={() => setDialog("template")}>
              <BookmarkPlus aria-hidden />
              Zapisz jako posiłek
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" size="sm" aria-label={`Dodaj: ${label}`} onClick={onAdd}>
          <Plus aria-hidden />
          Dodaj
        </Button>
      </div>
      {entries.length === 0 ? (
        <div className="flex flex-wrap items-center gap-x-2 border-t py-1 pr-2 pl-4 text-sm text-muted-foreground">
          <p className="py-1.5">Nic tu jeszcze nie ma.</p>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setDialog("copy")}>
            <Copy aria-hidden />
            Kopiuj z innego dnia
          </Button>
        </div>
      ) : (
        <table className="w-full table-fixed text-sm">
          {/* Szerokości są tu, bo w wąskiej tabeli nagłówek jest tylko dla czytników. */}
          <colgroup>
            <col />
            <col className="hidden w-18 @lg:table-column" />
            <col className="w-14" />
            <col className={macroCol} />
            <col className={macroCol} />
            <col className={macroCol} />
            <col className="w-12" />
          </colgroup>
          <thead className="text-xs text-muted-foreground @max-lg:sr-only">
            <tr className="border-t">
              <th scope="col" className="py-1.5 pr-2 pl-4 text-left font-normal">
                Produkt
              </th>
              <th scope="col" className="hidden px-2.5 text-right font-normal @lg:table-cell">
                Ilość, g
              </th>
              <th scope="col" className="px-1.5 text-right font-normal">
                kcal
              </th>
              <th scope="col" className={macroHead}>
                <abbr title="Białko (g)" className="text-protein no-underline">
                  B
                </abbr>
              </th>
              <th scope="col" className={macroHead}>
                <abbr title="Węglowodany (g)" className="text-carbs no-underline">
                  W
                </abbr>
              </th>
              <th scope="col" className={macroHead}>
                <abbr title="Tłuszcz (g)" className="text-fat no-underline">
                  T
                </abbr>
              </th>
              <th scope="col">
                <span className="sr-only">Akcje</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                onEdit={() => setEditing(entry)}
                onDelete={() => remove(entry)}
              />
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <EntryDialog
          entry={editing}
          onClose={() => setEditing(null)}
          onDelete={() => {
            setEditing(null);
            remove(editing);
          }}
        />
      )}
      {dialog === "copy" && (
        <CopyDialog date={date} today={today} mealType={mealType} onClose={() => setDialog(null)} />
      )}
      {dialog === "template" && (
        <SaveTemplateDialog date={date} mealType={mealType} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}
