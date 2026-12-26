import { ContentGridSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function CategoryLoading() {
  return (
    <div className="min-h-screen bg-[#050505] pb-20">
      <section className="relative flex h-[68svh] min-h-[480px] items-end overflow-hidden lg:h-[75svh]">
        <Skeleton className="absolute inset-0 h-full w-full rounded-none opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/45 to-black/20" />
        <div className="relative z-10 w-full px-5 pb-10 sm:px-8 md:px-12 lg:px-16">
          <Skeleton className="h-12 w-72 rounded-xl md:h-16 md:w-96" />
        </div>
      </section>
      <div className="w-full px-5 pt-10 sm:px-8 md:px-12 lg:px-16">
        <ContentGridSkeleton count={18} />
      </div>
    </div>
  );
}
