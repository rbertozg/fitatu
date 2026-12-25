import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Szkielet strony: układ jak w gotowym widoku, żeby nic nie skakało po wczytaniu. */
export function PageSkeleton({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-label="Wczytywanie" className={cn("animate-pulse", className)}>
      {children}
    </div>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return <div className={cn("rounded-xl border bg-card", className)} />;
}
