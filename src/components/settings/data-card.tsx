"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Eraser, Upload } from "lucide-react";
import { toast } from "sonner";
import { clearAllHistory } from "@/actions/settings";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import { useAction } from "@/hooks/use-action";
import { formatDayLong, isDateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { readApiError, readBackupFile, type BackupPreview } from "./backup-file";

const NO_CONNECTION = "Brak połączenia z aplikacją. Spróbuj ponownie.";

async function downloadBackup(): Promise<void> {
  try {
    const response = await fetch("/api/export", { cache: "no-store" });
    if (!response.ok) {
      toast.error(await readApiError(response, "Nie udało się przygotować kopii."));
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download =
      /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "pulse-kopia.json";
    link.click();
    // Przeglądarka musi zdążyć rozpocząć pobieranie.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success("Pobrano kopię danych");
  } catch {
    toast.error(NO_CONNECTION);
  }
}

function RestoreDialog({ backup, onClose }: { backup: BackupPreview; onClose: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const rows = [
    ["Wpisy w dzienniku", backup.foodLogs],
    ["Treningi", backup.workouts],
    ["Zapisy nawyków", backup.habitLogs],
    ["Pomiary masy ciała", backup.weights],
  ] as const;

  async function restore() {
    setPending(true);
    try {
      const response = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: backup.body,
      });
      if (!response.ok) {
        toast.error(await readApiError(response, "Nie udało się odtworzyć kopii. Dane bez zmian."));
        return;
      }
      toast.success("Odtworzono dane z kopii");
      onClose();
      router.refresh();
    } catch {
      toast.error(NO_CONNECTION);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent role="alertdialog" showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Odtworzyć dane z kopii?</DialogTitle>
          <DialogDescription>
            Zawartość pliku zastąpi wszystko, co jest teraz w Pulse. Jeśli obecne dane są potrzebne, najpierw pobierz ich kopię.
          </DialogDescription>
        </DialogHeader>
        <dl className="divide-y rounded-lg border px-3 text-sm">
          <div className="flex justify-between gap-3 py-2">
            <dt className="text-muted-foreground">Kopia z dnia</dt>
            <dd>{isDateString(backup.exportedAt) ? formatDayLong(backup.exportedAt) : "nieznany"}</dd>
          </div>
          {rows.map(([label, total]) => (
            <div key={label} className="flex justify-between gap-3 py-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatNumber(total)}</dd>
            </div>
          ))}
        </dl>
        <Button variant="outline" disabled={pending} onClick={downloadBackup}>
          <Download aria-hidden />
          Pobierz kopię obecnych danych
        </Button>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={pending} />}>Anuluj</DialogClose>
          <Button variant="destructive" disabled={pending} onClick={restore}>
            {pending ? "Odtwarzanie…" : "Zastąp dane"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DataCard() {
  const { pending: clearing, run } = useAction();
  const [downloading, setDownloading] = useState(false);
  const [backup, setBackup] = useState<BackupPreview | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Pozwala wybrać ten sam plik drugi raz.
    event.target.value = "";
    if (!file) return;
    const preview = await readBackupFile(file);
    if (preview) setBackup(preview);
    else toast.error("To nie jest kopia danych Pulse. Wybierz plik pulse-kopia-….json.");
  }

  return (
    <div id="dane" className="scroll-mt-20 space-y-4">
      <section aria-labelledby="backup-title" className="rounded-xl border bg-card p-4">
        <h2 id="backup-title" className="font-semibold">Kopia zapasowa</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Dane są tylko w lokalnej bazie na tym komputerze. Pobieraj kopię co jakiś czas i trzymaj ją w innym miejscu.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <Button
            variant="outline"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true);
              await downloadBackup();
              setDownloading(false);
            }}
          >
            <Download aria-hidden />
            {downloading ? "Przygotowywanie…" : "Pobierz kopię"}
          </Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <Upload aria-hidden />
            Odtwórz z pliku
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Plik z kopią danych"
            tabIndex={-1}
            className="sr-only"
            onChange={chooseFile}
          />
        </div>
      </section>
      <section aria-labelledby="clear-title" className="rounded-xl border bg-card p-4">
        <h2 id="clear-title" className="font-semibold">Zacznij od nowa</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Usuwa dziennik, treningi, zapisy nawyków i pomiary, także przykładowe. Produkty, plany, ćwiczenia, nawyki i cele zostają.
        </p>
        <Button variant="destructive" className="mt-4 w-full" disabled={clearing} onClick={() => setConfirmClear(true)}>
          <Eraser aria-hidden />
          {clearing ? "Usuwanie…" : "Usuń historię"}
        </Button>
      </section>
      {backup && <RestoreDialog backup={backup} onClose={() => setBackup(null)} />}
      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Usunąć całą historię?"
        description="Tego nie da się cofnąć. Jeśli historia może się przydać, najpierw pobierz kopię."
        confirmLabel="Usuń historię"
        onConfirm={() => run(clearAllHistory, { success: "Historia usunięta" })}
      />
    </div>
  );
}
