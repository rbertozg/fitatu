import { PageSkeleton, SkeletonCard } from "@/components/shared/skeleton";

export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <div className="h-11 border-b" />
      <SkeletonCard className="h-64" />
      <SkeletonCard className="h-64" />
    </PageSkeleton>
  );
}
