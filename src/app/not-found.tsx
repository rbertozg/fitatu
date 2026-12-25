import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Nie ma takiej strony" };

export default function NotFound() {
  return (
    <section className="mx-auto mt-10 max-w-xl rounded-xl border bg-card p-6 md:p-8">
      <h2 className="text-xl font-semibold">Nie ma takiej strony</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Adres jest nieaktualny albo zawiera literówkę. Twoje dane są bezpieczne.
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-6" })}>
        Przejdź do dzisiejszego dnia
      </Link>
    </section>
  );
}
