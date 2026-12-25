"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { deletePlan, duplicatePlan, restorePlan, savePlan } from "@/actions/workouts";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import type { ExerciseOption, Plan } from "@/lib/workout-queries";
import {
  editPlan,
  isDirty,
  newPlanEditor,
  parkedEditor,
  parkEditor,
  toPlanInput,
  type Editor,
} from "./plan-draft";
import { PlanEditor } from "./plan-editor";
import { PlanList } from "./plan-list";
import { UnsavedDialog } from "./unsaved-dialog";

const NEW_PLAN = "nowy";

/** Dokąd użytkownik szedł, gdy zatrzymały go niezapisane zmiany. */
type Destination = { kind: "editor"; editor: Editor } | { kind: "list" } | { kind: "link"; href: string };

function initialEditor(plans: Plan[], param: string | null): Editor | null {
  if (param === NEW_PLAN) return newPlanEditor();
  const plan = plans.find((item) => item.id === param) ?? plans[0];
  return plan ? editPlan(plan) : null;
}

/** Parametr `plan` w adresie: na telefonie edytor zamiast listy, wszędzie powrót po odświeżeniu. */
function setPlanParam(value: string | null, mode: "push" | "replace") {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete("plan");
  else url.searchParams.set("plan", value);
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

export function PlansTab({ plans, exercises }: { plans: Plan[]; exercises: ExerciseOption[] }) {
  const router = useRouter();
  const param = useSearchParams().get("plan");
  const { pending, run } = useAction();
  const [editor, setEditor] = useState(() => parkedEditor() ?? initialEditor(plans, param));
  const [blocked, setBlocked] = useState<Destination | null>(null);
  const [unsavedOpen, setUnsavedOpen] = useState(false);
  const openedFromList = useRef(false);
  const dirty = isDirty(editor);

  useEffect(() => parkEditor(dirty ? editor : null), [dirty, editor]);

  // Linki (zakładki, menu) też porzuciłyby zmiany.
  useEffect(() => {
    if (!dirty) return;
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = link?.getAttribute("href");
      if (!href?.startsWith("/")) return;
      event.preventDefault();
      event.stopPropagation();
      setBlocked({ kind: "link", href });
      setUnsavedOpen(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  function openEditor(next: Editor) {
    setEditor(next);
    const value = next.planId ?? NEW_PLAN;
    // Na telefonie edytor to osobny krok, więc „wstecz” wraca z niego do listy.
    const step = param === null && !window.matchMedia("(min-width: 64rem)").matches;
    if (step) {
      openedFromList.current = true;
      window.scrollTo(0, 0);
    }
    setPlanParam(value, step ? "push" : "replace");
  }

  function closeEditor() {
    if (openedFromList.current) window.history.back();
    else setPlanParam(null, "replace");
    openedFromList.current = false;
  }

  function go(destination: Destination) {
    if (destination.kind === "editor") openEditor(destination.editor);
    else if (destination.kind === "list") closeEditor();
    else router.push(destination.href);
  }

  function leaveTo(destination: Destination) {
    if (dirty) {
      setBlocked(destination);
      setUnsavedOpen(true);
    } else {
      go(destination);
    }
  }

  function discard() {
    setUnsavedOpen(false);
    setEditor((current) =>
      current?.planId ? { ...current, draft: current.baseline } : initialEditor(plans, null),
    );
    if (blocked) go(blocked);
  }

  function save(destination?: Destination) {
    if (!editor) return;
    const { draft } = editor;
    const input = toPlanInput(editor);
    if (typeof input === "string") {
      setUnsavedOpen(false);
      toast.error(input);
      return;
    }
    run(() => savePlan(input), {
      success: "Plan zapisany.",
      onError: () => setUnsavedOpen(false),
      onSuccess: ({ planId }) => {
        setUnsavedOpen(false);
        // Zmiany wpisane w trakcie zapisu zostają w `draft` jako niezapisane.
        setEditor((current) => current && { ...current, planId, baseline: draft });
        if (destination) go(destination);
        else if (param !== null) setPlanParam(planId, "replace");
      },
    });
  }

  function duplicate() {
    if (!editor?.planId) return;
    const { planId, baseline } = editor;
    run(() => duplicatePlan({ planId }), {
      success: "Utworzono kopię planu.",
      onSuccess: (copy) => {
        const draft = { ...baseline, name: copy.name };
        openEditor({ planId: copy.planId, draft, baseline: draft });
      },
    });
  }

  function remove() {
    if (!editor?.planId) return;
    const { planId } = editor;
    run(() => deletePlan({ planId }), {
      success: (plan) => `Usunięto plan „${plan.name}”.`,
      undo: restorePlan,
      onSuccess: () => {
        setEditor(initialEditor(plans.filter((plan) => plan.id !== planId), null));
        closeEditor();
      },
    });
  }

  const startNew = () => {
    // Zaczęty, niezapisany plan: wróć do niego zamiast tworzyć kolejny.
    if (editor?.planId === null) openEditor(editor);
    else leaveTo({ kind: "editor", editor: newPlanEditor() });
  };

  if (plans.length === 0 && (!editor || (param === null && !dirty))) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Nie masz jeszcze planu"
        description="Plan to lista ćwiczeń z seriami, powtórzeniami i przerwami. Z niego zaczniesz trening jednym stuknięciem."
        className="rounded-xl border bg-card"
      >
        <Button onClick={() => openEditor(newPlanEditor())}>Ułóż pierwszy plan</Button>
      </EmptyState>
    );
  }

  const editing = param !== null;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <PlanList
        plans={plans}
        editor={editor}
        dirty={dirty}
        disabled={pending}
        className={cn(editing && "max-lg:hidden")}
        onNew={startNew}
        onOpen={(plan) => {
          if (plan.id === editor?.planId) openEditor(editor);
          else leaveTo({ kind: "editor", editor: editPlan(plan) });
        }}
      />
      {editor && (
        <PlanEditor
          editor={editor}
          dirty={dirty}
          pending={pending}
          options={exercises}
          className={cn(!editing && "max-lg:hidden")}
          onChange={(change) =>
            setEditor((current) => current && { ...current, draft: change(current.draft) })
          }
          onSave={() => save()}
          onBack={() => leaveTo({ kind: "list" })}
          onDuplicate={duplicate}
          onDelete={remove}
        />
      )}
      <UnsavedDialog
        open={unsavedOpen}
        onOpenChange={setUnsavedOpen}
        pending={pending}
        onSave={() => save(blocked ?? undefined)}
        onDiscard={discard}
      />
    </div>
  );
}
