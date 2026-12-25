import { PageSkeleton, SkeletonCard } from "@/components/shared/skeleton";

export default function Loading() {
  return (
    <PageSkeleton className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:col-span-2 lg:grid-cols-4 xl:col-span-3">
        <SkeletonCard className="h-24" />
        <SkeletonCard className="h-24" />
        <SkeletonCard className="h-24" />
        <SkeletonCard className="h-24" />
      </div>
      <SkeletonCard className="hidden h-68 lg:col-span-2 lg:block xl:col-span-3" />
      <SkeletonCard className="h-135" />
      <SkeletonCard className="h-135" />
      <SkeletonCard className="h-135 max-xl:lg:col-span-2" />
    </PageSkeleton>
  );
}
