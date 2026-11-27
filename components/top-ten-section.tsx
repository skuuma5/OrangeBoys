"use client"

import * as React from "react"
import Link from "next/link"
import { Content } from "@/types"
import { ContentCard } from "./content-card"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useDragScroll } from "@/hooks/use-drag-scroll"

interface TopTenSectionProps {
  title?: string
  items: Content[]
  href?: string
}

export function TopTenSection({ title = "Top 10 Today", items, href }: TopTenSectionProps) {
  const { ref: scrollerRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>()
  const top10 = items.slice(0, 10)

  if (!top10.length) return null

  const scroll = (direction: "left" | "right") => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.scrollBy({
      left: direction === "right" ? scroller.clientWidth * 0.82 : -scroller.clientWidth * 0.82,
      behavior: "smooth",
    })
  }

  return (
    <section className="group/section relative space-y-3 py-5 md:py-7">
      {title && (
        <div className="w-full px-5 sm:px-8 md:px-12 lg:px-16">
          {href ? (
            <Link
              href={href}
              className="group/title inline-flex items-center gap-2 transition-colors"
            >
              <span className="h-6 w-1.5 rounded-full bg-primary" />
              <h2 className="flex items-center gap-1.5 text-2xl font-bold tracking-tight text-white transition-colors group-hover/title:text-primary">
                <span>{title}</span>
                <ChevronRight className="h-5 w-5 text-zinc-400 transition-all duration-200 group-hover/title:translate-x-1 group-hover/title:text-primary" />
              </h2>
            </Link>
          ) : (
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <span className="h-6 w-1.5 rounded-full bg-primary" />
              {title}
            </h2>
          )}
        </div>
      )}

      <div className="relative">
        <button
          type="button"
          aria-label={`Scroll ${title} left`}
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-gradient-to-r from-black via-black/80 to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/section:flex md:w-16"
        >
          <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
        </button>

        <div
          ref={scrollerRef}
          {...dragProps}
          className={`hide-scrollbar flex w-full gap-3 overflow-x-auto overflow-y-hidden px-5 py-4 select-none sm:gap-4 sm:px-8 md:px-12 lg:px-16 ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {top10.map((item, index) => (
            <div key={item.id} className="relative z-10 flex shrink-0 items-end transition-all hover:z-30">
              {/* Large Rank Number */}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none font-black leading-[0.8] tracking-tighter text-transparent -mr-6 sm:-mr-8 md:-mr-10 lg:-mr-12 z-0 text-[110px] sm:text-[140px] md:text-[170px] lg:text-[200px]"
                style={{
                  WebkitTextStroke: "2.5px rgba(255, 255, 255, 0.38)",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                }}
              >
                {index + 1}
              </span>

              {/* Movie/Series Poster Card */}
              <div className="relative z-10 w-[140px] shrink-0 sm:w-[165px] md:w-[190px] lg:w-[215px] xl:w-[230px]">
                <ContentCard content={item} />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          aria-label={`Scroll ${title} right`}
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-gradient-to-l from-black via-black/80 to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/section:opacity-100 md:w-16"
        >
          <ChevronRight className="h-8 w-8 drop-shadow-lg" />
        </button>
      </div>
    </section>
  )
}
