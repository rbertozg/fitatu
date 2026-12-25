"use client";

import { useId, useState, type KeyboardEvent } from "react";

/**
 * Wzorzec combobox + listbox: fokus zostaje w polu, strzałki przesuwają
 * zaznaczenie, Enter wybiera. Po zmianie `resetKey` zaznaczona jest pierwsza opcja.
 */
export function useListbox({
  open, count, resetKey, onSelect,
}: {
  open: boolean;
  count: number;
  resetKey: string;
  onSelect: (index: number) => void;
}) {
  const listId = useId();
  const [active, setActive] = useState({ key: resetKey, index: 0 });
  const activeIndex = active.key === resetKey ? Math.min(active.index, count - 1) : 0;
  const optionId = (index: number) => `${listId}-${index}`;

  function moveTo(index: number) {
    const next = (index + count) % count;
    setActive({ key: resetKey, index: next });
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  }

  return {
    activeIndex,
    inputProps: {
      role: "combobox",
      "aria-autocomplete": "list" as const,
      "aria-expanded": open,
      "aria-controls": open ? listId : undefined,
      "aria-activedescendant": open && count > 0 ? optionId(activeIndex) : undefined,
      onKeyDown: (event: KeyboardEvent) => {
        // Enter kończący kompozycję znaków (IME) nie jest wyborem.
        if (!open || count === 0 || event.nativeEvent.isComposing) return;
        if (event.key === "ArrowDown") moveTo(activeIndex + 1);
        else if (event.key === "ArrowUp") moveTo(activeIndex - 1);
        else if (event.key === "Enter") onSelect(activeIndex);
        else return;
        event.preventDefault();
      },
    },
    listProps: { id: listId, role: "listbox" },
    optionProps: (index: number, disabled = false) => ({
      id: optionId(index),
      role: "option",
      "aria-selected": index === activeIndex,
      "aria-disabled": disabled || undefined,
      onClick: () => onSelect(index),
    }),
  };
}
