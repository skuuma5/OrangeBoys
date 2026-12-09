"use client"

import { useCallback, useEffect, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useDragScroll } from "@/hooks/use-drag-scroll"

export function EpisodeCarousel({ children }: { children: React.ReactNode }) {
  const { ref: carouselRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>()
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollButtons = useCallback(() => {
    const carousel = carouselRef.current
    if (!carousel) return
    setCanScrollLeft(carousel.scrollLeft > 1)
    setCanScrollRight(carousel.scrollLeft + carousel.clientWidth < carousel.scrollWidth - 1)
  }, [carouselRef])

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
    <div className="group/episode-carousel relative -mx-5 sm:-mx-8 md:-mx-12 lg:-mx-16">
      <div
        ref={carouselRef}
        onScroll={updateScrollButtons}
        {...dragProps}
        className={`hide-scrollbar flex gap-4 overflow-x-auto overflow-y-hidden px-5 pb-5 select-none sm:px-8 md:px-12 lg:px-16 ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {children}
      </div>
      {canScrollLeft && <button type="button" onClick={() => scroll("left")} aria-label="Scroll episodes left" className="absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/episode-carousel:flex md:w-16">
        <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
      </button>}
      {canScrollRight && <button type="button" onClick={() => scroll("right")} aria-label="Scroll episodes right" className="absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/episode-carousel:opacity-100 md:w-16">
        <ChevronRight className="h-8 w-8 drop-shadow-lg" />
      </button>}
    </div>
  )
}
