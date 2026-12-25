"use client";

import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Plan } from "@/lib/workout-queries";
import type { Editor } from "./plan-draft";
import { planSize } from "./workout-format";

export function PlanList({
  plans, editor, dirty, disabled, onOpen, onNew, className,
}: {
  plans: Plan[];
  editor: Editor | null;
  dirty: boolean;
  disabled: boolean;
  onOpen: (plan: Plan) => void;
  onNew: () => void;
  className?: string;
}) {
  const row = (key: string, name: string, details: string, active: boolean, onClick: () => void) => (
    <li key={key}>
      <button
        type="button"
        aria-current={active || undefined}
        disabled={disabled}
        className={cn(
          "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
          active && "lg:bg-muted",
        )}
        onClick={onClick}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{name}</span>
          <span className="block text-xs text-muted-foreground tabular-nums">{details}</span>
          {active && dirty && <span className="text-xs text-carbs">niezapisane zmiany</span>}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground lg:hidden" aria-hidden />
      </button>
    </li>
  );

  return (
    <section aria-label="Lista planów" className={cn("rounded-xl border bg-card p-2", className)}>
      <ul className="space-y-0.5">
        {plans.map((plan) =>
          row(plan.id, plan.name, planSize(plan.exercises), plan.id === editor?.planId, () =>
            onOpen(plan),
          ),
        )}
        {editor?.planId === null &&
          row("new", editor.draft.name.trim() || "Nowy plan", planSize([]), true, onNew)}
      </ul>
      <Button variant="outline" className="mt-2 w-full" disabled={disabled} onClick={onNew}>
        <Plus aria-hidden />
        Nowy plan
      </Button>
    </section>
  );
}
