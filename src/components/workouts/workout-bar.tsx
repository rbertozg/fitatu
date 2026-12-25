"use client";

import { useState } from "react";
import { CheckCheck, RotateCw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RestControls, RestTimerPanel } from "./rest-timer";
import { restTimer, useRestTimer } from "./rest-timer-store";
import type { WorkoutTotals } from "./set-draft";
import { trackBarHeight } from "./track-bar-height";
import { useNow } from "./use-now";
import { formatClock, formatKg } from "./workout-format";

interface WorkoutStatus {
  startedAtMs: number;
  totals: WorkoutTotals;
  unsavedCount: number;
  onRetry: () => void;
  onFinish: () => void;
}

/** Przyklejony nad dolną nawigacją; od `xl` zastępuje go boczna kolumna. */
export function WorkoutBar(props: WorkoutStatus) {
  const { totals } = props;
  const [timerOpen, setTimerOpen] = useState(false);

  return (
    <section
      ref={trackBarHeight}
      aria-label="Pasek treningu"
      className="sticky bottom-[var(--bottom-nav)] z-20 -mx-4 mt-auto -mb-6 border-t bg-sidebar md:bottom-4 md:mx-0 md:mb-0 md:overflow-hidden md:rounded-xl md:border xl:hidden"
    >
      <RestStrip />
      <UnsavedNotice {...props} className="px-4 pt-2" />
      <div className="flex items-center gap-2 px-4 py-2">
        <dl className="flex min-w-0 flex-1 gap-5 text-xs text-muted-foreground tabular-nums">
          <Stat label="Czas" value={<Elapsed startedAtMs={props.startedAtMs} />} />
          <Stat label="Serie" value={`${totals.done}/${totals.total}`} />
          <Stat label="Objętość" value={formatKg(totals.volumeKg, 0)} className="max-sm:hidden" />
        </dl>
        <Button
          variant="outline"
          size="icon"
          aria-label="Licznik przerwy"
          onClick={() => setTimerOpen(true)}
        >
          <Timer aria-hidden />
        </Button>
        <Button onClick={props.onFinish}>
          <CheckCheck aria-hidden />
          Zakończ
        </Button>
      </div>
      <Dialog open={timerOpen} onOpenChange={(open) => setTimerOpen(open)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Przerwa</DialogTitle>
            <DialogDescription>
              Wybrana długość obowiązuje ćwiczenia bez własnej przerwy w planie.
            </DialogDescription>
          </DialogHeader>
          <RestTimerPanel />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Zamknij</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Boczna karta na szerokim ekranie. */
export function WorkoutSummary(props: WorkoutStatus) {
  const { totals } = props;
  return (
    <section aria-label="Podsumowanie treningu" className="rounded-xl border bg-card p-4">
      <dl className="grid grid-cols-3 gap-2 text-xs text-muted-foreground tabular-nums">
        <Stat label="Czas" value={<Elapsed startedAtMs={props.startedAtMs} />} />
        <Stat label="Serie" value={`${totals.done}/${totals.total}`} />
        <Stat label="Objętość" value={formatKg(totals.volumeKg, 0)} />
      </dl>
      <UnsavedNotice {...props} className="mt-3" />
      <Button size="lg" className="mt-4 w-full" onClick={props.onFinish}>
        <CheckCheck aria-hidden />
        Zakończ trening
      </Button>
    </section>
  );
}

function Stat({ label, value, className }: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt>{label}</dt>
      <dd className="text-base font-semibold whitespace-nowrap text-foreground">{value}</dd>
    </div>
  );
}

export function Elapsed({ startedAtMs }: { startedAtMs: number }) {
  const now = useNow(true, 1000);
  return <>{now === null ? "–:––" : formatClock((now - startedAtMs) / 1000)}</>;
}

function RestStrip() {
  const { running, finished, remainingSec, percent } = useRestTimer();
  if (!running && !finished) return null;
  return (
    <div className="border-b">
      <div className="h-1 bg-muted" aria-hidden>
        <div className="h-full bg-heat-3" style={{ width: `${percent}%` }} />
      </div>
      <div className="flex items-center gap-1.5 px-4 py-2">
        {running ? (
          <>
            <p role="timer" className="mr-auto text-xs text-muted-foreground">
              Przerwa
              <span className="block text-xl leading-tight font-semibold text-foreground tabular-nums">
                {formatClock(remainingSec)}
              </span>
            </p>
            <RestControls />
          </>
        ) : (
          <>
            <p role="status" className="mr-auto text-sm font-medium">
              Koniec przerwy, czas na serię
            </p>
            <Button variant="outline" onClick={() => restTimer.skip()}>
              OK
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function UnsavedNotice({ unsavedCount, onRetry, className }: WorkoutStatus & { className: string }) {
  if (unsavedCount === 0) return null;
  return (
    <div role="status" className={className}>
      <div className="flex items-center gap-2 text-sm text-carbs">
        <span className="mr-auto tabular-nums">Niezapisane serie: {unsavedCount}</span>
        <Button variant="outline" size="sm" className="text-foreground" onClick={onRetry}>
          <RotateCw aria-hidden />
          Ponów zapis
        </Button>
      </div>
    </div>
  );
}
