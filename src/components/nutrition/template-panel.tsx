"use client";

import { useId, useState } from "react";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  addMealTemplateToDiary, deleteFoodLogs, deleteMealTemplate, saveMealTemplate,
} from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { macrosForGrams, sumMacros, type Macros } from "@/lib/fitness";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { TemplateView } from "@/lib/nutrition-queries";
import { cn } from "@/lib/utils";
import { MacroLine } from "./macro-line";
import { mealLabel } from "./meals";
import { TemplateDialog } from "./template-dialog";
import type { AddTarget } from "./use-add-food";

const MAX_PORTIONS = 20;

const scale = (macros: Macros, ratio: number): Macros => ({
  kcal: macros.kcal * ratio,
  proteinG: macros.proteinG * ratio,
  carbsG: macros.carbsG * ratio,
  fatG: macros.fatG * ratio,
});

/** „+” dodaje wybraną liczbę porcji; rozwinięcie pokazuje składniki, porcje i edycję. */
function TemplateCard({
  template, target: { date, mealType }, onEdit, onDelete,
}: {
  template: TemplateView;
  target: AddTarget;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const id = useId();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("1");
  const parsed = parseDecimal(text);
  const portions = parsed !== null && parsed > 0 && parsed <= MAX_PORTIONS ? parsed : null;
  const shown = portions ?? 1;
  const totals = sumMacros(
    template.items.map(({ product, grams }) => macrosForGrams(product, grams)),
  );
  const isEmpty = template.items.length === 0;

  function add() {
    if (pending || portions === null) return;
    run(() => addMealTemplateToDiary({ id: template.id, date, mealType, portions }), {
      success: `Dodano posiłek: ${template.name}`,
      undo: ({ ids }) => deleteFoodLogs({ ids }),
    });
  }

  return (
    <li className="rounded-md border">
      <div className="flex items-center gap-1 pr-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-details`}
          onClick={() => setOpen(!open)}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <ChevronRight
            aria-hidden
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate" title={template.name}>
              {template.name}
            </span>
            <MacroLine macros={scale(totals, shown)} />
          </span>
        </button>
        <Button
          variant="outline"
          size="icon"
          disabled={pending || portions === null || isEmpty}
          aria-label={`Dodaj posiłek ${template.name}: ${mealLabel(mealType)}`}
          onClick={add}
        >
          <Plus aria-hidden />
        </Button>
      </div>
      <div id={`${id}-details`} hidden={!open} className="space-y-3 border-t p-2">
        {isEmpty ? (
          <p className="text-muted-foreground">
            Produkty z tego posiłku zostały usunięte. Edytuj go, aby dodać nowe.
          </p>
        ) : (
          <>
            <ul className="space-y-1">
              {template.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate" title={item.product.name}>
                    {item.product.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {formatNumber(item.grams * shown, 1)} g
                  </span>
                </li>
              ))}
            </ul>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              <Label htmlFor={`${id}-portions`}>Porcje</Label>
              <Input
                id={`${id}-portions`}
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={portions === null}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onFocus={(event) => event.target.select()}
                className="w-16 text-right tabular-nums"
              />
              <Button type="submit" className="flex-1" disabled={pending || portions === null}>
                Dodaj: {mealLabel(mealType)}
              </Button>
            </form>
          </>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Pencil aria-hidden />
            Edytuj
          </Button>
          <Button variant="outline" className="flex-1 text-destructive" onClick={onDelete}>
            <Trash2 aria-hidden />
            Usuń
          </Button>
        </div>
      </div>
    </li>
  );
}

export function TemplatePanel({
  templates, target,
}: {
  templates: readonly TemplateView[];
  target: AddTarget;
}) {
  const { run } = useAction();
  const [editing, setEditing] = useState<TemplateView | "new" | null>(null);

  const remove = ({ id, name, items }: TemplateView) =>
    run(() => deleteMealTemplate({ id }), {
      success: `Usunięto posiłek: ${name}`,
      // Pusty posiłek nie przechodzi walidacji zapisu i nie ma czego przywracać.
      undo:
        items.length === 0
          ? undefined
          : () =>
              saveMealTemplate({
                name,
                items: items.map(({ product, grams }) => ({ productId: product.id, grams })),
              }),
    });

  return (
    <div className="space-y-3">
      <Button variant="outline" className="w-full" onClick={() => setEditing("new")}>
        <Plus aria-hidden />
        Nowy posiłek
      </Button>
      {templates.length === 0 ? (
        <p className="px-2 text-muted-foreground">
          Zapisz zestaw produktów, który jesz często, a potem dodasz go jednym stuknięciem. Gotowy
          posiłek z dziennika zapiszesz z jego menu: „Zapisz jako posiłek”.
        </p>
      ) : (
        <ul className="space-y-2">
          {templates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              target={target}
              onEdit={() => setEditing(template)}
              onDelete={() => remove(template)}
            />
          ))}
        </ul>
      )}
      {editing && (
        <TemplateDialog
          template={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
