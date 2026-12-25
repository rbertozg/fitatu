import { PageSkeleton, SkeletonCard } from "@/components/shared/skeleton";

export default function Loading() {
  return (
    <PageSkeleton className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <SkeletonCard className="h-32" />
        <SkeletonCard className="h-44" />
        <SkeletonCard className="h-44" />
        <SkeletonCard className="h-44" />
      </div>
      <SkeletonCard className="hidden h-160 lg:block" />
    </PageSkeleton>
  );
}
