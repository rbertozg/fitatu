import { PageTabs, type PageTab } from "@/components/shared/page-tabs";

export type WorkoutTab = "aktywny" | "plany" | "cwiczenia" | "historia";

export const WORKOUT_TABS: readonly PageTab<WorkoutTab>[] = [
  { id: "aktywny", label: "Aktywny trening", shortLabel: "Trening", href: "/trening" },
  { id: "plany", label: "Plany treningowe", shortLabel: "Plany", href: "/trening?tab=plany" },
  { id: "cwiczenia", label: "Baza ćwiczeń", shortLabel: "Ćwiczenia", href: "/trening?tab=cwiczenia" },
  { id: "historia", label: "Historia", href: "/trening?tab=historia" },
];

export function WorkoutTabs({ active }: { active: WorkoutTab }) {
  return <PageTabs label="Widoki treningu" tabs={WORKOUT_TABS} active={active} />;
}
