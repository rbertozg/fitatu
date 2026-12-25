"use client";

import { useState, type RefObject } from "react";
import { Apple, Plus } from "lucide-react";
import { deleteProduct } from "@/actions/nutrition";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MealType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import type { DiaryData, FoodItem, ProductItem } from "@/lib/nutrition-queries";
import { FoodSearch } from "./food-search";
import { LogForm } from "./log-form";
import { MealPicker } from "./meal-picker";
import { ProductDialog } from "./product-form";
import { ProductList, ProductMenu } from "./product-list";
import { QuickEntryForm } from "./quick-entry-form";
import { TemplatePanel } from "./template-panel";
import type { AddTarget } from "./use-add-food";
import { isSameProduct, useLocalSearch, useOffSearch, type ProductChange } from "./use-food-search";

const TABS = [
  { value: "products", label: "Produkty" },
  { value: "templates", label: "Posiłki" },
  { value: "own", label: "Własne" },
  { value: "quick", label: "Szybki wpis" },
] as const;

const heading = "px-2 pb-1 text-xs font-medium text-muted-foreground";

/** Wspólna treść panelu na desktopie i arkusza na telefonie. */
export function QuickAdd({
  data, target, onMealTypeChange, searchRef, focusSearchAfterAdd, onDone,
}: {
  data: DiaryData;
  target: AddTarget;
  onMealTypeChange: (mealType: MealType) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  /** Na telefonie fokus w polu wysunąłby klawiaturę. */
  focusSearchAfterAdd: boolean;
  /** Tylko w arkuszu: zamknięcie w zasięgu kciuka po dodaniu kilku produktów. */
  onDone?: () => void;
}) {
  const { run } = useAction();
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  const [choice, setChoice] = useState<FoodItem | null>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState<ProductItem | null>(null);
  const local = useLocalSearch(query, version);
  const off = useOffSearch();

  const recent = data.recent[target.mealType];
  const recentIds = new Set(recent.map((product) => product.id));
  const otherFavorites = data.favorites.filter((product) => !recentIds.has(product.id));

  function applyChange(change: ProductChange) {
    setVersion((current) => current + 1);
    off.applyChange(change);
    setChoice((current) => {
      if (!current) return null;
      if (change.type === "deleted") return current.id === change.id ? null : current;
      return isSameProduct(current, change.product) ? change.product : current;
    });
  }

  function finishAdding(product: ProductItem) {
    applyChange({ type: "saved", product });
    setChoice(null);
    setQuery("");
    if (focusSearchAfterAdd) searchRef.current?.focus();
  }

  function confirmDelete({ id, name }: ProductItem) {
    run(() => deleteProduct({ id }), {
      success: `Usunięto produkt: ${name}`,
      onSuccess: () => applyChange({ type: "deleted", id }),
    });
  }

  const listProps = { target, onPick: setChoice, onAdded: finishAdding };
  const menuProps = { onEdit: setEditing, onDelete: setDeleting };

  return (
    <>
      <MealPicker value={target.mealType} onChange={onMealTypeChange} />
      <FoodSearch
        query={query}
        onQueryChange={(next) => {
          setQuery(next);
          setChoice(null);
        }}
        local={local}
        off={off}
        onRetryLocal={() => setVersion((current) => current + 1)}
        searchRef={searchRef}
        onCreate={setCreating}
        form={
          choice && (
            <LogForm
              key={`${choice.barcode ?? choice.id}-${choice.servingGrams}`}
              item={choice}
              target={target}
              onAdded={finishAdding}
              onSaved={(product) => applyChange({ type: "saved", product })}
              onCancel={() => {
                setChoice(null);
                if (focusSearchAfterAdd) searchRef.current?.focus();
              }}
              {...menuProps}
            />
          )
        }
        {...listProps}
      >
        <Tabs defaultValue="products" className="gap-3">
          <TabsList className="sticky top-0 z-10 w-full">
            {TABS.map(({ value, label }) => (
              <TabsTrigger key={value} value={value} className="flex-auto">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="products" className="space-y-4">
            {recent.length === 0 && otherFavorites.length === 0 && (
              <EmptyState
                icon={Apple}
                title="Tu pojawią się Twoje produkty"
                description="Wyszukaj pierwszy produkt powyżej albo dodaj własny. Potem dodasz go stąd jednym stuknięciem."
              >
                <Button variant="outline" onClick={() => setCreating("")}>
                  <Plus aria-hidden />
                  Nowy produkt
                </Button>
              </EmptyState>
            )}
            {recent.length > 0 && (
              <div>
                <h3 className={heading}>Ostatnie</h3>
                <ProductList products={recent} label="Ostatnie" {...listProps} />
              </div>
            )}
            {otherFavorites.length > 0 && (
              <div>
                <h3 className={heading}>Pozostałe ulubione</h3>
                <ProductList products={otherFavorites} label="Pozostałe ulubione" {...listProps} />
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates">
            <TemplatePanel templates={data.templates} target={target} />
          </TabsContent>

          <TabsContent value="own" className="space-y-3">
            <Button variant="outline" className="w-full" onClick={() => setCreating("")}>
              <Plus aria-hidden />
              Nowy produkt
            </Button>
            {data.ownProducts.length === 0 ? (
              <p className="px-2 text-muted-foreground">
                Nie masz jeszcze własnych produktów. Przepisz wartości z etykiety, a produkt zostanie
                w Twojej bazie.
              </p>
            ) : (
              <ProductList
                products={data.ownProducts}
                label="Własne produkty"
                renderMenu={(product) => <ProductMenu product={product} {...menuProps} />}
                {...listProps}
              />
            )}
          </TabsContent>

          <TabsContent value="quick">
            <QuickEntryForm target={target} />
          </TabsContent>
        </Tabs>
      </FoodSearch>
      {onDone && !choice && (
        <Button variant="secondary" size="lg" className="mb-3 w-full" onClick={onDone}>
          Gotowe
        </Button>
      )}

      {creating !== null && (
        <ProductDialog
          initialName={creating}
          onClose={() => setCreating(null)}
          onSaved={(product) => {
            applyChange({ type: "saved", product });
            setCreating(null);
            setChoice(product);
          }}
        />
      )}
      {editing && (
        <ProductDialog
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={(product) => {
            applyChange({ type: "saved", product });
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={`Usunąć „${deleting.name}”?`}
          description={deleteDescription(deleting, data)}
          confirmLabel="Usuń produkt"
          onConfirm={() => confirmDelete(deleting)}
        />
      )}
    </>
  );
}

function deleteDescription({ id }: ProductItem, { templates }: DiaryData): string {
  const names = templates
    .filter((template) => template.items.some((item) => item.product.id === id))
    .map((template) => `„${template.name}”`);
  const lost = names.length > 0 ? `Zniknie też z posiłków: ${names.join(", ")}. ` : "";
  return `${lost}Wpisy w dzienniku zostaną bez zmian. Tej operacji nie można cofnąć.`;
}
