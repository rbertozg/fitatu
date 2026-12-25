import type { Metadata } from "next";
import { HabitsManager } from "@/components/habits/habits-manager";
import { ProgressOverview } from "@/components/progress/progress-overview";
import { PROGRESS_TABS, ProgressTabs, type ProgressTab } from "@/components/progress/progress-tabs";
import { DataCard } from "@/components/settings/data-card";
import { SettingsForm } from "@/components/settings/settings-form";
import { withDb } from "@/db";
import { getSettings } from "@/lib/daily-summary";
import { addDays, isDateString, todayString, type DateString } from "@/lib/date";
import { getHabitRows, getStrengthProgress, getYearProgress } from "@/lib/progress-queries";

export const dynamic = "force-dynamic";

type SearchValue = string | string[] | undefined;
type SearchParams = Promise<Record<string, SearchValue>>;

function parseTab(value: SearchValue): ProgressTab {
  return PROGRESS_TABS.find((tab) => tab.id === value)?.id ?? "przeglad";
}

/** Dzień do otwarcia od razu po wejściu, jeśli mieści się na heatmapie. */
function parseDay(value: SearchValue, today: DateString): DateString | null {
  return isDateString(value) && value <= today && value >= addDays(today, -364) ? value : null;
}

async function OverviewTab({ day, exerciseId }: { day: SearchValue; exerciseId: SearchValue }) {
  const today = todayString();
  const [progress, strength] = await withDb(() =>
    Promise.all([
      getYearProgress(today),
      getStrengthProgress(typeof exerciseId === "string" ? exerciseId : null),
    ]),
  );
  return (
    <ProgressOverview
      progress={progress}
      strength={strength}
      today={today}
      initialDate={parseDay(day, today)}
    />
  );
}

async function HabitsTab() {
  const [habits, settings] = await withDb(() => Promise.all([getHabitRows(todayString()), getSettings()]));
  return <HabitsManager habits={habits} settings={settings} />;
}

async function SettingsTab() {
  const settings = await withDb(getSettings);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <SettingsForm settings={settings} />
      <DataCard />
    </div>
  );
}

const TITLES: Record<ProgressTab, string> = { przeglad: "Postęp", nawyki: "Nawyki", ustawienia: "Ustawienia" };

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  return { title: TITLES[parseTab((await searchParams).tab)] };
}

export default async function ProgressPage({ searchParams }: { searchParams: SearchParams }) {
  const { tab, date, exercise } = await searchParams;
  const active = parseTab(tab);
  return (
    <>
      <ProgressTabs active={active} />
      {active === "przeglad" && <OverviewTab day={date} exerciseId={exercise} />}
      {active === "nawyki" && <HabitsTab />}
      {active === "ustawienia" && <SettingsTab />}
    </>
  );
}
