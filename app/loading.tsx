import {
  CarouselSectionSkeleton,
  ContinueWatchingSkeleton,
  HeroSkeleton,
} from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <div className="flex flex-col gap-0 bg-[#050505]">
      <HeroSkeleton />
      <div className="relative z-20 -mt-28 space-y-4 pb-20 sm:-mt-32 lg:-mt-36 lg:space-y-6">
        <ContinueWatchingSkeleton count={5} />
        <CarouselSectionSkeleton count={8} />
        <CarouselSectionSkeleton count={8} />
      </div>
    </div>
  );
}
