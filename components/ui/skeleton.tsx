import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton-shimmer rounded-lg", className)}
      {...props}
    />
  );
}

export function SkeletonText({
  lines = 2,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn(
            "h-3.5 rounded",
            idx === lines - 1 && lines > 1 ? "w-2/3" : "w-full"
          )}
        />
      ))}
    </div>
  );
}

export function PosterCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/[0.06] bg-zinc-950",
        className
      )}
    >
      <Skeleton className="h-full w-full rounded-none" />
    </div>
  );
}

export function LandscapeCardSkeleton({
  withMeta = true,
  className,
}: {
  withMeta?: boolean;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("w-full", className)}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.06] bg-zinc-950">
        <Skeleton className="h-full w-full rounded-none" />
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
          <div className="h-full w-1/3 bg-primary/40" />
        </div>
      </div>
      {withMeta && (
        <div className="mt-2 space-y-1.5">
          <Skeleton className="h-4 w-3/4 rounded" />
          <Skeleton className="h-3 w-1/3 rounded" />
        </div>
      )}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section
      aria-label="Loading featured content"
      aria-busy="true"
      className="relative flex h-[86svh] min-h-[580px] w-full items-end overflow-hidden bg-[#050505] sm:h-[88svh] lg:h-[92svh]"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/40 to-black/30" />
      <div className="relative z-10 flex w-full items-end justify-between gap-6 px-5 pb-36 sm:px-8 sm:pb-40 md:px-12 lg:px-16 lg:pb-44">
        <div className="w-full max-w-2xl space-y-4">
          <Skeleton className="h-14 w-64 rounded-xl sm:h-20 sm:w-88" />
          <div className="flex flex-wrap items-center gap-2.5">
            <Skeleton className="h-4 w-14 rounded" />
            <Skeleton className="h-4 w-10 rounded" />
            <Skeleton className="h-4 w-32 rounded" />
          </div>
          <SkeletonText lines={2} className="max-w-xl" />
          <div className="flex items-center gap-3 pt-2">
            <Skeleton className="h-12 w-28 rounded-full" />
            <Skeleton className="h-12 w-12 rounded-full" />
            <Skeleton className="h-12 w-12 rounded-full" />
          </div>
        </div>

        <div className="hidden items-center gap-1.5 pb-2 sm:flex">
          <Skeleton className="h-1 w-6 rounded-full bg-white/30" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-1 w-2 rounded-full" />
          ))}
        </div>
      </div>
    </section>
  );
}

export function ContinueWatchingSkeleton({ count = 5 }: { count?: number }) {
  return (
    <section aria-busy="true" className="w-full py-6 lg:py-8">
      <div className="mb-5 flex items-center justify-between px-5 sm:px-8 md:px-12 lg:px-16">
        <div className="flex items-center gap-2">
          <span className="h-6 w-1.5 rounded-full bg-primary/60" />
          <Skeleton className="h-7 w-44 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      <div className="hide-scrollbar flex gap-4 overflow-hidden px-5 pb-4 sm:gap-5 sm:px-8 md:px-12 lg:px-16">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="w-[280px] shrink-0 sm:w-[320px] lg:w-[350px]"
          >
            <LandscapeCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

export function CatalogHeroSkeleton() {
  return (
    <section
      aria-label="Loading catalog"
      aria-busy="true"
      className="relative flex h-[56svh] min-h-[420px] w-full items-end overflow-hidden bg-[#050505] sm:h-[62svh] lg:h-[68svh]"
    >
      <Skeleton className="absolute inset-0 h-full w-full rounded-none opacity-55" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/50 to-black/25" />
      <div className="relative z-10 w-full px-5 pb-10 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-xl space-y-3">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-10 w-64 rounded-xl sm:h-14 sm:w-80" />
          <SkeletonText lines={2} className="max-w-md" />
          <div className="flex items-center gap-3 pt-1">
            <Skeleton className="h-11 w-28 rounded-full" />
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function CarouselSectionSkeleton({
  hideTitle = false,
  count = 8,
}: {
  hideTitle?: boolean;
  count?: number;
}) {
  return (
    <section
      aria-busy="true"
      className="relative space-y-3 py-5 md:py-7"
    >
      {!hideTitle && (
        <div className="flex items-center gap-2 px-5 sm:px-8 md:px-12 lg:px-16">
          <span className="h-6 w-1.5 rounded-full bg-primary/60" />
          <Skeleton className="h-7 w-44 rounded-lg" />
        </div>
      )}
      <div className="hide-scrollbar flex w-full gap-3 overflow-hidden px-5 py-4 sm:gap-4 sm:px-8 md:px-12 lg:px-16">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="w-[150px] shrink-0 sm:w-[175px] md:w-[200px]"
          >
            <PosterCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

export function ContentGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading titles"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <PosterCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div aria-busy="true" className="min-h-screen bg-[#050505] text-white">
      <section className="relative min-h-[88svh] w-full sm:min-h-[90svh] lg:min-h-[92svh]">
        <Skeleton className="absolute inset-0 h-full w-full rounded-none opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/60 to-black/30" />
        <div className="relative z-10 w-full px-5 pb-10 pt-[max(7rem,26svh)] sm:px-8 sm:pt-[30svh] md:px-12 md:pb-14 md:pt-[34svh] lg:px-16">
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              <Skeleton className="h-4 w-36 rounded" />
              <Skeleton className="h-14 w-72 rounded-xl sm:h-20 sm:w-[420px]" />
              <div className="flex flex-wrap items-center gap-3">
                <Skeleton className="h-5 w-14 rounded" />
                <Skeleton className="h-5 w-20 rounded" />
                <Skeleton className="h-5 w-10 rounded" />
                <Skeleton className="h-5 w-14 rounded" />
              </div>
              <SkeletonText lines={3} className="max-w-2xl" />
              <div className="flex items-center gap-3 pt-1">
                <Skeleton className="h-12 w-32 rounded-full" />
                <Skeleton className="h-12 w-12 rounded-full" />
                <Skeleton className="h-12 w-12 rounded-full" />
              </div>
            </div>
            <div className="hidden w-full max-w-[320px] justify-self-end rounded-2xl border border-white/10 bg-black/55 p-5 lg:mt-8 lg:block">
              <Skeleton className="mb-4 h-4 w-20 rounded" />
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex justify-between border-b border-white/5 pb-3"
                  >
                    <Skeleton className="h-4 w-20 rounded" />
                    <Skeleton className="h-4 w-24 rounded" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="w-full space-y-10 px-5 pb-20 sm:px-8 md:px-12 lg:px-16">
        <section className="py-6">
          <Skeleton className="mb-6 h-7 w-28 rounded-lg" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="w-[112px] shrink-0 text-center sm:w-[128px]">
                <Skeleton className="mx-auto h-[112px] w-[112px] rounded-full sm:h-[128px] sm:w-[128px]" />
                <Skeleton className="mx-auto mt-3 h-4 w-20 rounded" />
                <Skeleton className="mx-auto mt-1 h-3 w-16 rounded" />
              </div>
            ))}
          </div>
        </section>
        <section className="py-4">
          <Skeleton className="mb-6 h-7 w-44 rounded-lg" />
          <Skeleton className="aspect-video w-full rounded-2xl" />
        </section>
      </div>
    </div>
  );
}

export function CommentListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading comments" className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-3 w-24 rounded" />
              </div>
              <SkeletonText lines={2} />
              <div className="flex gap-4 pt-1">
                <Skeleton className="h-3.5 w-10 rounded" />
                <Skeleton className="h-3.5 w-12 rounded" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading profile"
      className="container mx-auto max-w-5xl px-4 pb-24 pt-28 md:px-8 md:pt-32"
    >
      <div className="flex flex-col gap-10 md:flex-row">
        <aside className="w-full space-y-2 md:w-64 md:shrink-0">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-xl" />
          ))}
        </aside>
        <div className="flex-1 space-y-6 rounded-3xl border border-white/10 bg-zinc-950/70 p-6 sm:p-8">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-40 rounded" />
              <Skeleton className="h-4 w-52 rounded" />
            </div>
          </div>
          <div className="space-y-4 pt-2">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-36 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HistoryPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading watch history"
      className="mx-auto min-h-screen w-full px-5 pb-20 pt-32 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mb-8 space-y-3">
        <Skeleton className="h-3.5 w-24 rounded" />
        <Skeleton className="h-10 w-56 rounded-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-white/10 bg-zinc-950"
          >
            <LandscapeCardSkeleton withMeta={false} />
            <div className="space-y-2 p-4">
              <Skeleton className="h-4 w-3/4 rounded" />
              <Skeleton className="h-3 w-1/2 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WatchlistPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading My List"
      className="min-h-screen pb-28 pt-24"
    >
      <div className="container mx-auto space-y-10 px-4 md:px-8">
        <section className="space-y-4">
          <div className="flex flex-col items-center gap-2">
            <Skeleton className="h-7 w-64 rounded-lg" />
            <Skeleton className="h-4 w-80 max-w-full rounded" />
          </div>
          <div className="flex items-center justify-center gap-4 overflow-hidden py-4">
            <Skeleton className="hidden h-56 w-36 rounded-2xl opacity-50 sm:block" />
            <Skeleton className="h-64 w-44 rounded-2xl opacity-75" />
            <Skeleton className="h-72 w-48 rounded-2xl" />
            <Skeleton className="h-64 w-44 rounded-2xl opacity-75" />
            <Skeleton className="hidden h-56 w-36 rounded-2xl opacity-50 sm:block" />
          </div>
        </section>
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-primary/60" />
            <Skeleton className="h-7 w-32 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-full" />
          </div>
          <ContentGridSkeleton count={12} />
        </section>
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto max-w-6xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-3 w-12 rounded" />
            </div>
            <div className="mt-3 space-y-2">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-8 w-16 rounded" />
              <Skeleton className="h-3 w-24 rounded" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/80 lg:col-span-2">
          <div className="border-b border-white/10 px-4 py-4 sm:px-6">
            <Skeleton className="h-5 w-44 rounded" />
          </div>
          <div className="divide-y divide-white/5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-xl" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-40 rounded" />
                    <Skeleton className="h-3 w-28 rounded" />
                  </div>
                </div>
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-6">
            <Skeleton className="h-5 w-32 rounded" />
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex justify-between">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-3.5 w-16 rounded" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-6">
            <Skeleton className="h-5 w-28 rounded" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Skeleton className="h-3.5 w-28 rounded" />
                    <Skeleton className="h-3 w-36 rounded" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-32 rounded-lg" />
        <Skeleton className="h-4 w-40 rounded" />
      </div>
      <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/50">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-4 px-5 py-4"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-3 w-44 rounded" />
              </div>
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminLiveTvSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-[#2E2621] bg-[#14110F] p-5 sm:p-6">
          <Skeleton className="h-6 w-32 rounded" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-28 rounded" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          ))}
          <div className="flex gap-2.5 pt-2">
            <Skeleton className="h-11 w-36 rounded-md" />
            <Skeleton className="h-11 w-24 rounded-md" />
          </div>
        </div>
        <div className="space-y-4 rounded-xl border border-[#2E2621] bg-[#14110F] p-5 sm:p-6">
          <Skeleton className="h-6 w-44 rounded" />
          <Skeleton className="h-9 w-full rounded-md" />
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-48 rounded" />
                <Skeleton className="h-5 w-16 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
