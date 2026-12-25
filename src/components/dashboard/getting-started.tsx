import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SetupStep {
  title: string;
  description: string;
  href: string;
  done: boolean;
}

/** Lista na start; znika, gdy wszystkie kroki są zrobione. */
export function GettingStarted({ steps }: { steps: readonly SetupStep[] }) {
  if (steps.every((step) => step.done)) return null;
  return (
    <section
      aria-labelledby="setup-title"
      className="rounded-xl border border-heat-2 bg-card p-4 lg:order-first lg:col-span-2 xl:col-span-3"
    >
      <h2 id="setup-title" className="font-semibold">Zacznij tutaj</h2>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(({ title, description, href, done }, index) => (
          <li key={href}>
            <Link
              href={href}
              className="flex h-full items-start gap-3 rounded-lg border p-3 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                  done && "border-heat-3 bg-heat-3 text-background",
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3} aria-label="zrobione" /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block font-medium", done && "text-muted-foreground line-through")}>{title}</span>
                <span className="block text-muted-foreground">{description}</span>
              </span>
              <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
