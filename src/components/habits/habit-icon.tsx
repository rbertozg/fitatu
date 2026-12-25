import {
  Bed, BookOpen, Brain, CircleCheck, Droplets, Drumstick, Dumbbell, Flame, Footprints,
  Leaf, Pill, StretchHorizontal, Sun, type LucideIcon, type LucideProps,
} from "lucide-react";

export const HABIT_ICONS: Readonly<Record<string, { icon: LucideIcon; label: string }>> = {
  "circle-check": { icon: CircleCheck, label: "Znacznik" },
  droplets: { icon: Droplets, label: "Woda" },
  footprints: { icon: Footprints, label: "Kroki" },
  pill: { icon: Pill, label: "Suplementy" },
  stretch: { icon: StretchHorizontal, label: "Rozciąganie" },
  bed: { icon: Bed, label: "Sen" },
  flame: { icon: Flame, label: "Kalorie" },
  drumstick: { icon: Drumstick, label: "Białko" },
  dumbbell: { icon: Dumbbell, label: "Trening" },
  book: { icon: BookOpen, label: "Czytanie" },
  brain: { icon: Brain, label: "Medytacja" },
  leaf: { icon: Leaf, label: "Warzywa" },
  sun: { icon: Sun, label: "Spacer" },
};

export function HabitIcon({ name, ...props }: LucideProps & { name: string }) {
  const Icon = (HABIT_ICONS[name] ?? HABIT_ICONS["circle-check"]).icon;
  return <Icon aria-hidden {...props} />;
}
