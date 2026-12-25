"use client";

import { useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { createHabit, updateHabit } from "@/actions/habits";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HabitType } from "@/db/schema";
import { useAction } from "@/hooks/use-action";
import { WEEKDAYS_LONG, WEEKDAYS_SHORT } from "@/lib/date";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { HabitRow } from "@/lib/progress-queries";
import { cn } from "@/lib/utils";
import { HABIT_ICONS, HabitIcon } from "./habit-icon";
import { AUTO_HABIT_SOURCE, AUTO_HABIT_TYPES, HABIT_TYPE_LABELS, isAutoHabit } from "./habit-types";

const KINDS = [
  { id: "boolean", label: "Odhaczany", hint: "Zrobione albo nie, np. suplementy." },
  { id: "number", label: "Z liczbą", hint: "Ma dzienny cel, np. 2,5 l wody." },
  { id: "auto", label: "Automatyczny", hint: "Zalicza się sam na podstawie dziennika lub treningu." },
] as const;

const DAY_PRESETS = [
  { label: "Codziennie", days: [1, 2, 3, 4, 5, 6, 7] },
  { label: "Dni robocze", days: [1, 2, 3, 4, 5] },
  { label: "Weekend", days: [6, 7] },
] as const;

const TOGGLE =
  "flex h-9 items-center justify-center rounded-md border text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11";
const TOGGLE_ON = "border-heat-3 bg-heat-1 text-foreground";
const TOGGLE_OFF = "text-muted-foreground hover:bg-muted hover:text-foreground";

function RadioCard({
  name, checked, onSelect, className, children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-9 cursor-pointer flex-col justify-center rounded-md border px-2.5 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:min-h-11",
        checked ? TOGGLE_ON : TOGGLE_OFF,
        className,
      )}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onSelect} />
      {children}
    </label>
  );
}

function TypeFields({ type, onChange }: { type: HabitType; onChange: (type: HabitType) => void }) {
  const kind = isAutoHabit(type) ? "auto" : type;
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Jak go zaliczasz</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {KINDS.map(({ id, label }) => (
            <RadioCard
              key={id}
              name="habit-kind"
              checked={kind === id}
              className="items-center px-1 text-center"
              onSelect={() => onChange(id === "auto" ? "auto_kcal" : id)}
            >
              {label}
            </RadioCard>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{KINDS.find(({ id }) => id === kind)?.hint}</p>
      </fieldset>
      {kind === "auto" && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Kiedy ma się zaliczyć</legend>
          <div className="grid gap-1.5">
            {AUTO_HABIT_TYPES.map((value) => (
              <RadioCard key={value} name="habit-auto" checked={type === value} onSelect={() => onChange(value)}>
                <span className="font-medium text-foreground">{HABIT_TYPE_LABELS[value]}</span>
                <span className="text-xs">{AUTO_HABIT_SOURCE[value]}</span>
              </RadioCard>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

function DayFields({ value, onChange }: { value: readonly number[]; onChange: (days: number[]) => void }) {
  const isPreset = (days: readonly number[]) =>
    days.length === value.length && days.every((day) => value.includes(day));
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">W które dni</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {DAY_PRESETS.map(({ label, days }) => (
          <button
            key={label}
            type="button"
            aria-pressed={isPreset(days)}
            onClick={() => onChange([...days])}
            className={cn(TOGGLE, isPreset(days) ? TOGGLE_ON : TOGGLE_OFF)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {WEEKDAYS_SHORT.map((label, index) => {
          const day = index + 1;
          const active = value.includes(day);
          return (
            <button
              key={label}
              type="button"
              aria-label={WEEKDAYS_LONG[index]}
              aria-pressed={active}
              onClick={() => onChange(active ? value.filter((item) => item !== day) : [...value, day])}
              className={cn(TOGGLE, active ? TOGGLE_ON : TOGGLE_OFF)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function IconFields({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Ikona</legend>
      <div className="grid grid-cols-7 gap-1.5">
        {Object.entries(HABIT_ICONS).map(([key, { label }]) => (
          <button
            key={key}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={cn(TOGGLE, value === key ? TOGGLE_ON : TOGGLE_OFF)}
          >
            <HabitIcon name={key} className="size-4" />
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function HabitForm({
  habit,
  nameRef,
  onSaved,
}: {
  habit: HabitRow | null;
  nameRef: React.RefObject<HTMLInputElement | null>;
  onSaved: () => void;
}) {
  const { pending, run } = useAction();
  const [name, setName] = useState(habit?.name ?? "");
  const [icon, setIcon] = useState(habit?.icon ?? "circle-check");
  const [type, setType] = useState<HabitType>(habit?.type ?? "boolean");
  const [target, setTarget] = useState(
    habit?.type === "number" ? formatNumber(habit.targetValue, 2) : "",
  );
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [activeDays, setActiveDays] = useState<number[]>(habit?.activeDays ?? [1, 2, 3, 4, 5, 6, 7]);
  const typeLocked = habit !== null && habit.logCount > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const targetValue = type === "number" ? parseDecimal(target) : 1;
    if (targetValue === null || targetValue <= 0) {
      toast.error("Podaj cel jako liczbę większą od zera, np. 8 albo 2,5.");
      return;
    }
    if (activeDays.length === 0) {
      toast.error("Wybierz co najmniej jeden dzień tygodnia.");
      return;
    }
    const fields = { name, icon, type, targetValue, unit, activeDays };
    run(() => (habit ? updateHabit(habit.id, fields) : createHabit(fields)), {
      success: habit ? "Zapisano nawyk" : "Dodano nawyk",
      onSuccess: onSaved,
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="space-y-1.5">
        <Label htmlFor="habit-name">Nazwa</Label>
        <Input
          ref={nameRef}
          id="habit-name"
          required
          maxLength={80}
          autoComplete="off"
          placeholder="np. Woda"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      {typeLocked ? (
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Rodzaj: {HABIT_TYPE_LABELS[type]}.</span>{" "}
          {isAutoHabit(type) && `Zalicza się sam. ${AUTO_HABIT_SOURCE[type]} `}
          Rodzaju nie można zmienić, bo nawyk ma już historię.
        </p>
      ) : (
        <TypeFields type={type} onChange={setType} />
      )}

      {type === "number" && (
        <div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="habit-target">Cel dzienny</Label>
              <Input
                id="habit-target"
                inputMode="decimal"
                autoComplete="off"
                placeholder="np. 2,5"
                className="tabular-nums"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-unit">Jednostka</Label>
              <Input
                id="habit-unit"
                maxLength={20}
                autoComplete="off"
                autoCapitalize="none"
                placeholder="np. l"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              />
            </div>
          </div>
          {typeLocked && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Nowy cel działa od kolejnych zapisów. Zaliczone wcześniej dni się nie zmienią.
            </p>
          )}
        </div>
      )}

      <div>
        <DayFields value={activeDays} onChange={setActiveDays} />
        {habit && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Zmiana dni działa też wstecz: wpłynie na serie i kalendarz.
          </p>
        )}
      </div>

      <IconFields value={icon} onChange={setIcon} />

      <DialogFooter className="sticky -bottom-4 z-10 flex-row justify-end bg-muted max-sm:mb-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] max-sm:*:flex-1">
        <DialogClose render={<Button type="button" variant="outline" />}>Anuluj</DialogClose>
        <Button type="submit" disabled={pending}>
          {habit ? "Zapisz" : "Dodaj nawyk"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Dodawanie (`habit = null`) i edycja nawyku. */
export function HabitDialog({
  open,
  habit,
  onClose,
}: {
  open: boolean;
  habit: HabitRow | null;
  onClose: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md"
        // Na dotyku fokus w polu od razu wysunąłby klawiaturę na pół formularza.
        initialFocus={(openType) => (openType === "touch" ? true : nameRef.current)}
      >
        <DialogHeader className="flex-row items-center justify-between">
          <DialogTitle>{habit ? "Edytuj nawyk" : "Nowy nawyk"}</DialogTitle>
          <DialogClose render={<Button variant="ghost" size="icon" aria-label="Zamknij" />}>
            <X aria-hidden />
          </DialogClose>
        </DialogHeader>
        <HabitForm habit={habit} nameRef={nameRef} onSaved={onClose} />
      </DialogContent>
    </Dialog>
  );
}
