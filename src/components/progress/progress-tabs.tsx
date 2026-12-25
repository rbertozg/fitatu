import { PageTabs, type PageTab } from "@/components/shared/page-tabs";

export type ProgressTab = "przeglad" | "nawyki" | "ustawienia";

export const PROGRESS_TABS: readonly PageTab<ProgressTab>[] = [
  { id: "przeglad", label: "Przegląd", href: "/postep" },
  { id: "nawyki", label: "Nawyki", href: "/postep?tab=nawyki" },
  { id: "ustawienia", label: "Ustawienia", href: "/postep?tab=ustawienia" },
];

export function ProgressTabs({ active }: { active: ProgressTab }) {
  return <PageTabs label="Sekcje postępu" tabs={PROGRESS_TABS} active={active} className="mb-4" />;
}
