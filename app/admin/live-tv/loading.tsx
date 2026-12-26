import { AdminLiveTvSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function AdminLiveTvLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-56 rounded-lg" />
        <Skeleton className="h-4 w-72 rounded" />
      </div>
      <AdminLiveTvSkeleton />
    </div>
  );
}
