"use client";

import type { ReactNode, RefObject } from "react";
import { Globe, Plus, RotateCw, Search, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { plural } from "@/lib/format";
import type { FoodItem, ProductItem } from "@/lib/nutrition-queries";
import { cn } from "@/lib/utils";
import { FoodLabel } from "./food-label";
import { defaultGrams, formatGrams } from "./portion";
import { useAddFood, type AddTarget } from "./use-add-food";
import { MIN_QUERY_LENGTH, type useLocalSearch, type useOffSearch } from "./use-food-search";
import { useListbox } from "./use-listbox";

type Option = { type: "food"; item: FoodItem } | { type: "off" } | { type: "create" };

const optionClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/50 aria-selected:bg-muted aria-selected:ring-1 aria-selected:ring-ring aria-selected:ring-inset";
const groupLabel = "px-2 pt-1 pb-1 text-xs font-medium text-muted-foreground";

/**
 * Wyszukiwarka z listą wyników; bez wpisanej nazwy pokazuje `children`.
 * Ostatnie opcje listy to działania, więc całość da się obsłużyć strzałkami i Enterem.
 */
export function FoodSearch({
  query, onQueryChange, local, off, onRetryLocal, target, searchRef, onPick, onAdded, onCreate, form, children,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  local: ReturnType<typeof useLocalSearch>;
  off: ReturnType<typeof useOffSearch>;
  onRetryLocal: () => void;
  target: AddTarget;
  searchRef: RefObject<HTMLInputElement | null>;
  onPick: (item: FoodItem) => void;
  onAdded: (product: ProductItem) => void;
  onCreate: (name: string) => void;
  /** Formularz porcji zastępuje listę; pole wyszukiwania zostaje wtedy tylko na desktopie. */
  form: ReactNode;
  /** Widok bez wpisanej nazwy. */
  children: ReactNode;
}) {
  const { pending, add } = useAddFood(target, onAdded);
  const name = query.trim();
  const active = name.length >= MIN_QUERY_LENGTH;
  // Wyniki Open Food Facts dotyczą konkretnego zapytania; po zmianie nazwy znikają.
  const offResult = off.result?.query === name ? off.result : null;

  const localOptions = local.products.map((item): Option => ({ type: "food", item }));
  const offOptions: Option[] =
    !offResult || offResult.loading || offResult.error
      ? [{ type: "off" }]
      : offResult.products.map((item) => ({ type: "food", item }));
  const options: Option[] = [...localOptions, ...offOptions, { type: "create" }];

  function select(index: number) {
    const option = options[index];
    // Lista z poprzedniego zapytania czeka na nowe wyniki i nie przyjmuje wyboru.
    if (!option || local.loading) return;
    if (option.type === "food") onPick(option.item);
    else if (option.type === "create") onCreate(name);
    else if (!offResult?.loading) void off.search(name);
  }

  const listbox = useListbox({
    open: active && !form,
    count: options.length,
    resetKey: name,
    onSelect: select,
  });

  const foodOption = (item: FoodItem, index: number) => {
    const grams = defaultGrams(item);
    return (
      <li key={item.barcode ?? item.id} {...listbox.optionProps(index)} className={cn(optionClass, "pr-0")}>
        <FoodLabel item={item} grams={grams} />
        {/* Skrót dla myszy i dotyku: opcja listy nie może zawierać przycisku,
            a klawiatura i czytnik ekranu dodają przez formularz porcji. */}
        <span
          title="Dodaj od razu"
          className={buttonVariants({ variant: "outline", size: "sm", className: "min-w-19 tabular-nums" })}
          onClick={(event) => {
            event.stopPropagation();
            if (!pending && !local.loading) add(item, grams);
          }}
        >
          <Plus aria-hidden />
          {formatGrams(grams)}
        </span>
      </li>
    );
  };

  return (
    <>
      <div className={cn("relative shrink-0", form && "max-lg:hidden")}>
        <Search
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-4 text-muted-foreground"
        />
        <Input
          ref={searchRef}
          type="search"
          enterKeyHint="search"
          aria-label="Szukaj produktu"
          placeholder="Szukaj produktu"
          autoComplete="off"
          maxLength={80}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          {...listbox.inputProps}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query !== "") {
              // Pierwszy Esc czyści pole, dopiero następny zamyka arkusz.
              event.preventDefault();
              event.stopPropagation();
              onQueryChange("");
              return;
            }
            listbox.inputProps.onKeyDown(event);
          }}
          className="pr-11 pl-8 [&::-webkit-search-cancel-button]:hidden"
        />
        {query !== "" ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Wyczyść wyszukiwanie"
            className="absolute inset-y-0 right-0 text-muted-foreground"
            onClick={() => {
              onQueryChange("");
              searchRef.current?.focus();
            }}
          >
            <X aria-hidden />
          </Button>
        ) : (
          <kbd
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-2 my-auto hidden h-5 rounded border px-1.5 font-sans text-xs text-muted-foreground lg:block"
          >
            /
          </kbd>
        )}
      </div>
      {form}
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", form && "hidden")}>
        <p role="status" className="sr-only">
          {active && describeResults(local, offResult)}
        </p>
        {!active && children}
        {active && (
          <>
            {local.error && (
              <div role="alert" className="flex items-center justify-between gap-2 px-2 pb-2">
                <p>{local.error}</p>
                <Button variant="outline" size="sm" onClick={onRetryLocal}>
                  <RotateCw aria-hidden />
                  Ponów
                </Button>
              </div>
            )}
            <ul
              {...listbox.listProps}
              aria-label="Wyniki wyszukiwania"
              aria-busy={local.loading}
              className="space-y-0.5"
            >
              {!local.error && (
                <li role="presentation" className={groupLabel}>
                  {localLabel(local, name)}
                </li>
              )}
              {local.products.map((item, index) => foodOption(item, index))}
              <li role="presentation" className={cn(groupLabel, "pt-3")}>
                {offLabel(offResult)}
              </li>
              {offOptions.map((option, position) => {
                const index = localOptions.length + position;
                if (option.type === "food") return foodOption(option.item, index);
                return (
                  <li
                    key="off"
                    {...listbox.optionProps(index, offResult?.loading)}
                    className={optionClass}
                  >
                    <Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">
                      {offAction(offResult, name)}
                    </span>
                  </li>
                );
              })}
              <li role="presentation" className="mx-2 my-1 border-t" />
              <li {...listbox.optionProps(options.length - 1)} className={optionClass}>
                <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 truncate">Dodaj własny produkt „{name}”</span>
              </li>
            </ul>
          </>
        )}
      </div>
    </>
  );
}

type LocalState = ReturnType<typeof useLocalSearch>;
type OffState = ReturnType<typeof useOffSearch>["result"];

function localLabel(local: LocalState, name: string): string {
  if (local.loading) return "Szukam w Twojej bazie…";
  return local.products.length > 0 ? "Twoja baza" : `Twoja baza: brak „${name}”`;
}

function offAction(result: OffState, name: string): string {
  if (result?.loading) return "Szukam…";
  return result?.error ? "Spróbuj ponownie" : `Szukaj „${name}” w Open Food Facts`;
}

function offLabel(result: OffState): string {
  if (!result) return "Nie ma go w Twojej bazie?";
  if (result.error) return result.error;
  return result.loading || result.products.length > 0
    ? "Open Food Facts"
    : "Open Food Facts: brak produktu z pełnymi wartościami";
}

const countLabel = (count: number) => `${count} ${plural(count, "wynik", "wyniki", "wyników")}`;

/** Treść dla czytnika ekranu, bo fokus zostaje w polu. */
function describeResults(local: LocalState, off: OffState): string {
  if (local.loading || off?.loading) return "";
  if (off) return off.products.length > 0 ? `Open Food Facts: ${countLabel(off.products.length)}` : offLabel(off);
  return local.products.length > 0 ? `Twoja baza: ${countLabel(local.products.length)}` : "Brak wyników w Twojej bazie";
}
