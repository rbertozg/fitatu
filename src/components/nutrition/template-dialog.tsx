"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { saveMealTemplate } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { macrosForGrams, sumMacros } from "@/lib/fitness";
import { parseDecimal } from "@/lib/format";
import type { ProductItem, TemplateView } from "@/lib/nutrition-queries";
import { MacroLine } from "./macro-line";
import { isValidGrams, toInputValue } from "./meals";
import { defaultGrams } from "./portion";
import { useDialogFocus } from "./use-dialog-focus";
import { useLocalSearch } from "./use-food-search";
import { useListbox } from "./use-listbox";

interface DraftItem {
  key: number;
  product: ProductItem;
  grams: string;
}

const macrosOf = ({ product, grams }: DraftItem) => {
  const parsed = parseDecimal(grams);
  return macrosForGrams(product, isValidGrams(parsed) ? parsed : 0);
};

function ProductSearch({ onAdd }: { onAdd: (product: ProductItem) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const search = useLocalSearch(query);

  const listbox = useListbox({
    open: search.active,
    count: search.products.length,
    resetKey: query.trim(),
    onSelect: (index) => {
      if (search.loading) return;
      onAdd(search.products[index]);
      setQuery("");
    },
  });

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>Dodaj produkt z bazy</Label>
      <Input
        id={id}
        type="search"
        value={query}
        maxLength={80}
        autoComplete="off"
        placeholder="Szukaj po nazwie lub marce"
        onChange={(event) => setQuery(event.target.value)}
        {...listbox.inputProps}
        onKeyDown={(event) => {
          // Enter w wyszukiwarce nigdy nie zapisuje całego posiłku.
          if (event.key === "Enter") event.preventDefault();
          listbox.inputProps.onKeyDown(event);
        }}
      />
      {search.active && (
        <div className="max-h-44 overflow-y-auto overscroll-contain rounded-md border bg-background p-1">
          <ul {...listbox.listProps} aria-label="Znalezione produkty">
            {search.products.map((product, index) => (
              <li
                key={product.id}
                {...listbox.optionProps(index)}
                className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-muted/50 aria-selected:bg-muted pointer-coarse:min-h-11"
              >
                <span className="min-w-0 flex-1 truncate">
                  {product.name}
                  {product.brand && <span className="text-muted-foreground"> · {product.brand}</span>}
                </span>
                <Plus className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              </li>
            ))}
          </ul>
          {search.products.length === 0 && (
            <p role="status" className="px-2 py-1.5 text-muted-foreground">
              {search.loading
                ? "Szukam…"
                : (search.error ?? "Nie ma takiego produktu w Twojej bazie. Dodaj go w zakładce „Własne”.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function TemplateDialog({
  template, onClose,
}: {
  template: TemplateView | null;
  onClose: () => void;
}) {
  const nameId = useId();
  const { pending, run } = useAction();
  const dialogFocus = useDialogFocus();
  const [name, setName] = useState(template?.name ?? "");
  const [items, setItems] = useState<DraftItem[]>(
    () =>
      template?.items.map(({ product, grams }, key) => ({
        key,
        product,
        grams: toInputValue(grams),
      })) ?? [],
  );

  const addItem = (product: ProductItem) =>
    setItems((current) => [
      ...current,
      {
        key: Math.max(-1, ...current.map((item) => item.key)) + 1,
        product,
        grams: toInputValue(defaultGrams(product)),
      },
    ]);

  const setGrams = (key: number, grams: string) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, grams } : item)));

  function submit() {
    if (pending) return;
    run(
      () =>
        saveMealTemplate({
          id: template?.id,
          name,
          items: items.map(({ product, grams }) => ({
            productId: product.id,
            grams: parseDecimal(grams) ?? Number.NaN,
          })),
        }),
      { success: "Zapisano posiłek", onSuccess: onClose },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...dialogFocus} className="sm:max-w-lg">
        <form
          className="grid min-w-0 gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{template ? "Edytuj posiłek" : "Nowy posiłek"}</DialogTitle>
            <DialogDescription>Zestaw produktów, który dodasz jednym stuknięciem.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={nameId}>Nazwa</Label>
            <Input
              id={nameId}
              value={name}
              maxLength={80}
              autoComplete="off"
              placeholder="Np. Owsianka z bananem"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <ProductSearch onAdd={addItem} />
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed px-3 py-4 text-center text-muted-foreground">
              Wyszukaj produkty powyżej, aby złożyć posiłek.
            </p>
          ) : (
            <div>
              <ul aria-label="Składniki" className="divide-y border-y">
                {items.map((item) => (
                  <li key={item.key} className="flex items-center gap-2 py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate" title={item.product.name}>
                        {item.product.name}
                      </p>
                      <MacroLine macros={macrosOf(item)} />
                    </div>
                    <Input
                      inputMode="decimal"
                      autoComplete="off"
                      aria-label={`Gramatura: ${item.product.name}`}
                      value={item.grams}
                      onChange={(event) => setGrams(item.key, event.target.value)}
                      onFocus={(event) => event.target.select()}
                      className="w-18 text-right tabular-nums"
                    />
                    <span className="text-muted-foreground">g</span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Usuń składnik: ${item.product.name}`}
                      className="-ml-1 text-muted-foreground"
                      onClick={() =>
                        setItems((current) => current.filter((other) => other.key !== item.key))
                      }
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex justify-between gap-2">
                <span className="text-muted-foreground">Razem</span>
                <MacroLine macros={sumMacros(items.map(macrosOf))} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Anuluj
            </Button>
            <Button type="submit" disabled={pending}>
              Zapisz posiłek
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
