import {
  CatalogHeroSkeleton,
  ContentGridSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function CatalogLoading() {
  return (
    <div className="min-h-screen bg-[#050505] pb-20">
      <CatalogHeroSkeleton />
      <div className="relative z-20 -mt-4 space-y-6 px-5 pt-2 sm:px-8 md:px-12 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
          <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:gap-2">
            <Skeleton className="h-9 w-full rounded-full sm:w-28" />
            <Skeleton className="h-9 w-full rounded-full sm:w-24" />
            <Skeleton className="h-9 w-full rounded-full sm:w-28" />
          </div>
        </div>
        <ContentGridSkeleton count={18} />
      </div>
    </div>
  );
}
