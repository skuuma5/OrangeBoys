"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

export function EpisodeCarousel({ children }: { children: React.ReactNode }) {
  const carouselRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollButtons = useCallback(() => {
    const carousel = carouselRef.current
    if (!carousel) return
    setCanScrollLeft(carousel.scrollLeft > 1)
    setCanScrollRight(carousel.scrollLeft + carousel.clientWidth < carousel.scrollWidth - 1)
  }, [])

  useEffect(() => {
    updateScrollButtons()
    window.addEventListener("resize", updateScrollButtons)
    return () => window.removeEventListener("resize", updateScrollButtons)
  }, [updateScrollButtons])

  const scroll = (direction: "left" | "right") => {
    const carousel = carouselRef.current
    if (!carousel) return
    carousel.scrollBy({ left: direction === "left" ? -carousel.clientWidth * 0.8 : carousel.clientWidth * 0.8, behavior: "smooth" })
  }

  return (
    <div className="group/episode-carousel relative">
      <div ref={carouselRef} onScroll={updateScrollButtons} className="hide-scrollbar flex gap-4 overflow-x-auto scroll-smooth pb-5">
        {children}
      </div>
      {canScrollLeft && <button type="button" onClick={() => scroll("left")} aria-label="Scroll episodes left" className="absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-gradient-to-r from-black to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/episode-carousel:flex md:w-16">
        <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
      </button>}
      {canScrollRight && <button type="button" onClick={() => scroll("right")} aria-label="Scroll episodes right" className="absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-gradient-to-l from-black to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/episode-carousel:opacity-100 md:w-16">
        <ChevronRight className="h-8 w-8 drop-shadow-lg" />
      </button>}
    </div>
  )
}
