"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { parseRow, type DraftRow } from "./plan-draft";
import { formatClock } from "./workout-format";

const REST_OPTIONS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const AUTO = "auto";

/** Ćwiczenie w planie: na telefonie nazwa nad polami, na szerokim ekranie wszystko w jednym wierszu. */
export function PlanRow({
  row, isFirst, isLast, onChange, onMove, onRemove,
}: {
  row: DraftRow;
  isFirst: boolean;
  isLast: boolean;
  onChange: (patch: Partial<DraftRow>) => void;
  onMove: (offset: 1 | -1) => void;
  onRemove: () => void;
}) {
  const { sets, repsMin, repsMax, rangeError } = parseRow(row);
  const count = (field: "sets" | "repsMin" | "repsMax", label: string, invalid: boolean) => (
    <Input
      inputMode="numeric"
      autoComplete="off"
      className="w-12 px-1 text-center"
      aria-label={`${row.name}: ${label}`}
      aria-invalid={invalid || undefined}
      value={row[field]}
      onChange={(event) => onChange({ [field]: event.target.value })}
      onFocus={(event) => event.target.select()}
    />
  );
  const { restSeconds } = row;
  const restOptions =
    restSeconds === null || REST_OPTIONS.includes(restSeconds)
      ? REST_OPTIONS
      : [...REST_OPTIONS, restSeconds].sort((a, b) => a - b);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-3 text-sm tabular-nums @2xl:grid-cols-[minmax(0,1fr)_auto_auto] @2xl:items-end @2xl:gap-x-4 @2xl:py-2">
      <div className="flex min-h-8 min-w-0 flex-col justify-center pointer-coarse:min-h-11">
        <p className="font-medium break-words">{row.name}</p>
        {rangeError && (
          <p className="text-xs text-destructive">Minimum jest większe niż maksimum.</p>
        )}
      </div>

      <div className="flex gap-3 @max-2xl:col-span-2 @max-2xl:row-start-2">
        <Field label="Serie" showAlways={isFirst}>{count("sets", "liczba serii", sets === null)}</Field>
        <Field label="Powtórzenia" showAlways={isFirst}>
          <span className="flex items-center gap-1 text-foreground">
            {count("repsMin", "minimum powtórzeń", repsMin === null || rangeError)}–
            {count("repsMax", "maksimum powtórzeń", repsMax === null || rangeError)}
          </span>
        </Field>
        <Field label="Przerwa" showAlways={isFirst} className="min-w-0 @max-md:flex-1">
          <Select
            value={restSeconds === null ? AUTO : String(restSeconds)}
            onValueChange={(value) =>
              onChange({ restSeconds: value === null || value === AUTO ? null : Number(value) })
            }
          >
            <SelectTrigger
              aria-label={`${row.name}: przerwa po serii`}
              className="w-full min-w-0 @md:w-24"
            >
              <SelectValue>
                {(value: string | null) =>
                  value === null || value === AUTO ? AUTO : formatClock(Number(value))
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO}>auto</SelectItem>
              {restOptions.map((seconds) => (
                <SelectItem key={seconds} value={String(seconds)}>
                  {formatClock(seconds)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="-mr-2 flex">
        <Button
          variant="ghost"
          size="icon"
          disabled={isFirst}
          aria-label={`Przesuń wyżej: ${row.name}`}
          onClick={() => onMove(-1)}
        >
          <ArrowUp aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          disabled={isLast}
          aria-label={`Przesuń niżej: ${row.name}`}
          onClick={() => onMove(1)}
        >
          <ArrowDown aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" aria-label={`Usuń z planu: ${row.name}`} onClick={onRemove}>
          <X aria-hidden />
        </Button>
      </div>
    </li>
  );
}

function Field({ label, showAlways, className, children }: {
  label: string;
  /** Na szerokim ekranie podpis ma tylko pierwszy wiersz, jak nagłówek kolumny. */
  showAlways: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <span
        className={cn("mb-1 block text-xs text-muted-foreground", !showAlways && "@2xl:hidden")}
        aria-hidden
      >
        {label}
      </span>
      {children}
    </div>
  );
}
