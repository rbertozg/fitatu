import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ContributionHeatmap } from "@/components/charts/contribution-heatmap";
import { buttonVariants } from "@/components/ui/button";
import type { DaySummary, Streaks } from "@/lib/daily-summary";
import { formatNumber, plural } from "@/lib/format";

export function ActivityCard({ days, streaks }: { days: readonly DaySummary[]; streaks: Streaks }) {
  const perfect = days.filter((day) => day.level === 4).length;
  return (
    <section
      aria-labelledby="activity-title"
      className="min-w-0 rounded-xl border bg-card p-4 lg:order-first lg:col-span-2 xl:col-span-3"
    >
      <div className="mb-3 grid grid-cols-[1fr_auto] items-center gap-x-4 sm:grid-cols-[auto_1fr_auto]">
        <h2 id="activity-title" className="font-semibold">Aktywność z ostatniego roku</h2>
        <p className="text-sm text-muted-foreground tabular-nums max-sm:order-last max-sm:col-span-2">
          {formatNumber(perfect)} {plural(perfect, "dzień", "dni", "dni")} na 100%, najdłuższa seria{" "}
          {formatNumber(streaks.longest)} {plural(streaks.longest, "dzień", "dni", "dni")}
        </p>
        <Link href="/postep" className={buttonVariants({ variant: "ghost", size: "sm", className: "-mr-2" })}>
          Szczegóły
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <ContributionHeatmap
        days={days.map(({ date, level, completedCount, activeCount, percent, habits }) => ({
          date,
          level,
          skipped: activeCount === 0 && habits.length > 0,
          detail:
            activeCount > 0
              ? `Nawyki: ${completedCount} z ${activeCount} (${percent}%)`
              : habits.length > 0
                ? "Dzień pominięty"
                : "Brak nawyków",
        }))}
      />
    </section>
  );
}
