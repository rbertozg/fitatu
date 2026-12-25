"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Pytanie przy wychodzeniu z planu, w którym są niezapisane zmiany. */
export function UnsavedDialog({
  open, onOpenChange, pending, onSave, onDiscard,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent role="alertdialog" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Zapisać zmiany w planie?</DialogTitle>
          <DialogDescription>Bez zapisu przepadną.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Button size="lg" disabled={pending} onClick={onSave}>
            Zapisz i wyjdź
          </Button>
          <Button size="lg" variant="destructive" disabled={pending} onClick={onDiscard}>
            Porzuć zmiany
          </Button>
          <Button size="lg" variant="ghost" onClick={() => onOpenChange(false)}>
            Wróć do edycji
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
