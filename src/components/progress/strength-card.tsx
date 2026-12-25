"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { StrengthChart } from "@/components/charts/strength-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { formatDayShort } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { StrengthPoint, StrengthProgress } from "@/lib/progress-queries";
import { cn } from "@/lib/utils";
import { ChartCard, type Stat } from "./chart-card";
import { ExerciseSelect } from "./exercise-select";
import { formatSigned } from "./signed";

// Twarde spacje: na wąskim ekranie opis łamie się między serią a datą, nie w środku.
const formatSet = ({ weightKg, reps }: StrengthPoint["bestSet"]) =>
  `${formatNumber(weightKg, 2)}\u00a0kg\u00a0×\u00a0${reps}`;
const describeSet = ({ bestSet, date }: StrengthPoint) =>
  `${formatSet(bestSet)}, ${formatDayShort(date).replace(" ", "\u00a0")}`;

function describeStats(points: readonly StrengthPoint[]): Stat[] {
  const first = points[0];
  const last = points[points.length - 1];
  const record = points.reduce((best, point) => (point.best1Rm > best.best1Rm ? point : best));
  return [
    { label: "Ostatni trening", value: `${formatNumber(last.best1Rm, 1)} kg`, note: describeSet(last) },
    { label: "Rekord", value: `${formatNumber(record.best1Rm, 1)} kg`, note: describeSet(record) },
    {
      label: "Zmiana",
      value: points.length > 1 ? `${formatSigned(last.best1Rm - first.best1Rm, 1)} kg` : "–",
      note: points.length > 1 ? `od ${formatDayShort(first.date)} ${first.date.slice(0, 4)}` : "po drugim treningu",
    },
  ];
}

export function StrengthCard({ strength }: { strength: StrengthProgress }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { options, selectedId, points } = strength;
  const selected = options.find((option) => option.id === selectedId);

  if (!selected || points.length === 0) {
    return (
      <ChartCard title="Siła">
        <EmptyState
          icon={Dumbbell}
          title="Brak ukończonych serii z ciężarem"
          description="Zakończ trening z co najmniej jedną serią roboczą, a zobaczysz, jak rośnie siła."
        >
          <Link href="/trening" className={buttonVariants({ variant: "outline" })}>
            Przejdź do treningu
          </Link>
        </EmptyState>
      </ChartCard>
    );
  }

  return (
    <ChartCard
      title="Siła"
      description="Szacowany 1RM z najlepszej serii każdego treningu"
      stats={describeStats(points)}
      table={{
        columns: ["Data", "Szacowany 1RM", "Najlepsza seria", "Największy ciężar"],
        rows: points
          .map((point) => [
            `${formatDayShort(point.date)} ${point.date.slice(0, 4)}`,
            `${formatNumber(point.best1Rm, 1)} kg`,
            formatSet(point.bestSet),
            `${formatNumber(point.maxWeight, 2)} kg`,
          ])
          .reverse(),
      }}
      action={
        <ExerciseSelect
          options={options}
          value={selected.id}
          onChange={(id) =>
            startTransition(() =>
              router.replace(`/postep?exercise=${encodeURIComponent(id)}`, { scroll: false }),
            )
          }
        />
      }
      footer={
        <p className="mt-3 text-xs text-muted-foreground">
          Szacowany 1RM to ciężar, który prawdopodobnie podniesiesz jeden raz. Liczymy go z serii roboczych, bez
          rozgrzewki: ciężar × (1 + powtórzenia ÷ 30). Im mniej powtórzeń w serii, tym dokładniejszy wynik.
        </p>
      }
    >
      <div className={cn("transition-opacity", pending && "opacity-50")} aria-busy={pending}>
        <StrengthChart points={points} exerciseName={selected.name} />
      </div>
    </ChartCard>
  );
}
