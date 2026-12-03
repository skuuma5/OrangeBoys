"use client"

import Link from "next/link"
import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import type { WatchProviderItem } from "@/lib/tmdb"

const FALLBACK_PROVIDERS: WatchProviderItem[] = [
  { id: "8", name: "Netflix", logoUrl: "https://image.tmdb.org/t/p/w154/rK1KljqmbvO9HQa1PBFLILWah72.png" },
  { id: "9", name: "Prime Video", logoUrl: "https://image.tmdb.org/t/p/w154/gMZdpavHmxFNnLpMHwVxfqeux2g.png" },
  { id: "337", name: "Disney+", logoUrl: "https://image.tmdb.org/t/p/w154/5eZ872CghnHFLB1j8grszbrx0dx.png" },
  { id: "350", name: "Apple TV+", logoUrl: "https://image.tmdb.org/t/p/w154/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png" },
  { id: "15", name: "Hulu", logoUrl: "https://image.tmdb.org/t/p/w154/44uAnmSqvA4yBOdbPWN8YgQHjWm.png" },
  { id: "1899", name: "HBO Max", logoUrl: "https://image.tmdb.org/t/p/w154/skypuy7SXuugIQeYg0IglmzoKaS.png" },
  { id: "531", name: "Paramount+", logoUrl: "https://image.tmdb.org/t/p/w154/h5DcR0J2EESLitnhR8xLG1QymTE.png" },
  { id: "386", name: "Peacock", logoUrl: "https://image.tmdb.org/t/p/w154/a1UIdq5BrkcAxnxcUhFsNbXnxeu.png" },
  { id: "283", name: "Crunchyroll", logoUrl: "https://image.tmdb.org/t/p/w154/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png" },
  { id: "43", name: "Starz", logoUrl: "https://image.tmdb.org/t/p/w154/h25xjouKmiSmFiiqw0aDXbxGZo7.png" },
  { id: "526", name: "AMC+", logoUrl: "https://image.tmdb.org/t/p/w154/wsCUflcmL4dCkzBUaGP8cj1cTkh.png" },
  { id: "34", name: "MGM+", logoUrl: "https://image.tmdb.org/t/p/w154/q63Uzpu7JAs566vA2G23Lk7LcID.png" },
  { id: "188", name: "YouTube Premium", logoUrl: "https://image.tmdb.org/t/p/w154/eWHpKZihdiY617s5LipWJWvN28U.png" },
  { id: "192", name: "YouTube", logoUrl: "https://image.tmdb.org/t/p/w154/5Maob4o5w8oZnNeYpCDyVFD3M7X.png" },
  { id: "73", name: "Tubi TV", logoUrl: "https://image.tmdb.org/t/p/w154/9dEuvA8wg5TSeFBZlPxSVxFdimJ.png" },
  { id: "300", name: "Pluto TV", logoUrl: "https://image.tmdb.org/t/p/w154/fN4czqaMQNLeF6sSSIjGbAWzvwK.png" },
]

function ProviderLogo({ name, logoUrl }: { name: string; logoUrl: string }) {
  const [failed, setFailed] = React.useState(false)

  if (failed || !logoUrl) {
    return (
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-800 px-2 text-center text-xs font-bold text-white sm:h-[72px] sm:w-[72px]">
        {name}
      </div>
    )
  }

  return (
    <div className="h-16 w-16 overflow-hidden rounded-2xl shadow-lg ring-1 ring-white/10 transition-transform duration-300 group-hover:scale-105 sm:h-[72px] sm:w-[72px]">
      <img
        src={logoUrl}
        alt={name}
        className="h-full w-full object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  )
}

export function ProviderSection({
  initialProviders,
}: {
  initialProviders?: WatchProviderItem[]
}) {
  const providers = initialProviders?.length ? initialProviders : FALLBACK_PROVIDERS
  const { ref: scrollerRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>()
  const [canScrollLeft, setCanScrollLeft] = React.useState(false)
  const [canScrollRight, setCanScrollRight] = React.useState(true)

  const updateScrollButtons = React.useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    setCanScrollLeft(scroller.scrollLeft > 2)
    setCanScrollRight(
      scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2
    )
  }, [scrollerRef])

  React.useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    updateScrollButtons()
    scroller.addEventListener("scroll", updateScrollButtons, { passive: true })
    window.addEventListener("resize", updateScrollButtons)

    return () => {
      scroller.removeEventListener("scroll", updateScrollButtons)
      window.removeEventListener("resize", updateScrollButtons)
    }
  }, [scrollerRef, updateScrollButtons])

  const scroll = (direction: "left" | "right") => {
    const scroller = scrollerRef.current
    if (!scroller) return

    scroller.scrollBy({
      left:
        direction === "right"
          ? scroller.clientWidth * 0.82
          : -scroller.clientWidth * 0.82,
      behavior: "smooth",
    })
  }

  return (
    <section className="group/provider relative z-20 w-full py-6 lg:py-8">
      <h2 className="mb-5 flex items-center gap-2 px-5 text-xl font-bold tracking-tight text-white sm:px-8 md:px-12 lg:px-16">
        <span className="h-6 w-1.5 rounded-full bg-primary" />
        Browse by Provider
      </h2>
      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            aria-label="Scroll providers left"
            onClick={() => scroll("left")}
            className="pointer-events-auto absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-gradient-to-r from-black to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/provider:flex group-hover/provider:opacity-100 md:w-16"
          >
            <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
          </button>
        )}

        <div
          ref={scrollerRef}
          {...dragProps}
          className={`hide-scrollbar flex gap-4 overflow-x-auto overflow-y-hidden px-5 py-2 select-none sm:gap-5 sm:px-8 md:px-12 lg:px-16 ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {providers.map((provider) => (
            <Link
              key={provider.id}
              href={`/provider/${provider.id}?name=${encodeURIComponent(provider.name)}`}
              aria-label={`Browse ${provider.name}`}
              className="group relative z-10 flex w-[76px] shrink-0 flex-col items-center gap-2 hover:z-20 sm:w-[86px]"
            >
              <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} />
              <span className="w-full truncate text-center text-[11px] font-medium text-white/70 transition-colors group-hover:text-white">
                {provider.name}
              </span>
            </Link>
          ))}
        </div>

        {canScrollRight && (
          <button
            type="button"
            aria-label="Scroll providers right"
            onClick={() => scroll("right")}
            className="pointer-events-none absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-gradient-to-l from-black to-transparent text-white opacity-0 transition-opacity duration-200 group-hover/provider:pointer-events-auto group-hover/provider:opacity-100 md:w-16"
          >
            <ChevronRight className="h-8 w-8 drop-shadow-lg" />
          </button>
        )}
      </div>
    </section>
  )
}
