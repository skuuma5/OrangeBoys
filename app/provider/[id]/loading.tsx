import { ContentGridSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function ProviderLoading() {
  return (
    <div className="min-h-screen bg-[#050505] pb-16">
      <div className="mx-auto w-full max-w-[1800px] px-5 pt-28 sm:px-8 sm:pt-32 md:px-12 lg:px-16">
        <div className="flex items-center gap-4 sm:gap-5">
          <Skeleton className="h-16 w-16 shrink-0 rounded-2xl sm:h-[76px] sm:w-[76px]" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-32 rounded" />
            <Skeleton className="h-10 w-52 rounded-xl sm:h-12 sm:w-64" />
          </div>
        </div>
        <div className="mt-8 flex items-center justify-between border-b border-white/10 pb-4">
          <Skeleton className="h-10 w-44 rounded-full" />
          <Skeleton className="h-4 w-28 rounded" />
        </div>
        <div className="pt-6">
          <ContentGridSkeleton count={18} />
        </div>
      </div>
    </div>
  );
}
