"use client";

import type { ReactNode } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FoodItem, ProductItem } from "@/lib/nutrition-queries";
import { FoodLabel } from "./food-label";
import { defaultGrams, formatGrams } from "./portion";
import { useAddFood, type AddTarget } from "./use-add-food";

/** Stuknięcie w nazwę otwiera formularz porcji, „+” dodaje widoczną gramaturę. */
function ProductRow({
  product, target, onPick, onAdded, menu,
}: {
  product: ProductItem;
  target: AddTarget;
  onPick: (item: FoodItem) => void;
  onAdded: (product: ProductItem) => void;
  menu: ReactNode;
}) {
  const { pending, add } = useAddFood(target, onAdded);
  const grams = defaultGrams(product);
  return (
    <li className="flex items-center gap-1 rounded-md hover:bg-muted/50">
      <button
        type="button"
        onClick={() => onPick(product)}
        className="flex min-h-11 min-w-0 flex-1 items-center rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <FoodLabel item={product} grams={grams} />
      </button>
      {menu}
      <Button
        variant="outline"
        size="sm"
        className="min-w-19 tabular-nums"
        disabled={pending}
        aria-label={`Dodaj od razu: ${product.name}, ${formatGrams(grams)}`}
        onClick={() => add(product, grams)}
      >
        <Plus aria-hidden />
        {formatGrams(grams)}
      </Button>
    </li>
  );
}

/** Menu „Edytuj / Usuń” produktu z lokalnej bazy. */
export function ProductMenu({
  product, onEdit, onDelete,
}: {
  product: ProductItem;
  onEdit: (product: ProductItem) => void;
  onDelete: (product: ProductItem) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Więcej: ${product.name}`}
            className="text-muted-foreground"
          />
        }
      >
        <MoreHorizontal aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onEdit(product)}>
          <Pencil aria-hidden />
          Edytuj produkt
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onDelete(product)}>
          <Trash2 aria-hidden />
          Usuń z bazy
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ProductList({
  products, label, target, onPick, onAdded, renderMenu,
}: {
  products: readonly ProductItem[];
  label: string;
  target: AddTarget;
  onPick: (item: FoodItem) => void;
  onAdded: (product: ProductItem) => void;
  renderMenu?: (product: ProductItem) => ReactNode;
}) {
  return (
    <ul aria-label={label} className="space-y-0.5">
      {products.map((product) => (
        <ProductRow
          key={product.id}
          product={product}
          target={target}
          onPick={onPick}
          onAdded={onAdded}
          menu={renderMenu?.(product)}
        />
      ))}
    </ul>
  );
}
