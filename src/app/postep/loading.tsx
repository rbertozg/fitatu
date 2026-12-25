import { PageSkeleton, SkeletonCard } from "@/components/shared/skeleton";

export default function Loading() {
  return (
    <PageSkeleton className="space-y-4">
      <div className="h-11 border-b" />
      <SkeletonCard className="h-84" />
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonCard className="h-105" />
        <SkeletonCard className="h-105" />
      </div>
    </PageSkeleton>
  );
}
