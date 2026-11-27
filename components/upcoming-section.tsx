"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import type { Content } from "@/types";

interface UpcomingSectionProps {
  title: string;
  items: Content[];
  href?: string;
  variant?: "upcoming" | "coming-soon";
}

function formatShortReleaseDate(item: Content): string {
  const raw = item.fullReleaseDate;
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const dt = new Date(`${raw}T00:00:00Z`);
    return dt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  }
  return item.releaseDate || "";
}

/**
 * Horizontal landscape carousel for Upcoming and Coming Soon sections.
 * - "upcoming": clean landscape cards with release date
 * - "coming-soon": ticket-style landscape cards with bottom-attached green COMING SOON ticket
 */
export function UpcomingSection({
  title,
  items,
  href,
  variant = "upcoming",
}: UpcomingSectionProps) {
  const { ref: scrollerRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>();
  const [failedIds, setFailedIds] = React.useState<Record<string, boolean>>({});

  if (items.length === 0) return null;

  const isComingSoon = variant === "coming-soon";

  const scroll = (direction: "left" | "right") => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left:
        direction === "right"
          ? scroller.clientWidth * 0.8
          : -scroller.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  return (
    <section className="group/upcoming relative space-y-2 py-4 md:py-5">
      <div className="w-full px-5 sm:px-8 md:px-12 lg:px-16">
        {href ? (
          <Link
            href={href}
            className="group/title inline-flex items-center gap-2 transition-colors"
          >
            <h2 className="flex items-center gap-1.5 text-xl font-bold tracking-tight text-white transition-colors group-hover/title:text-primary sm:text-2xl">
              <span>{title}</span>
              <ChevronRight className="h-5 w-5 text-zinc-400 transition-all duration-200 group-hover/title:translate-x-1 group-hover/title:text-primary" />
            </h2>
          </Link>
        ) : (
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            {title}
          </h2>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          aria-label={`Scroll ${title} left`}
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-gradient-to-r from-black via-black/80 to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/upcoming:flex md:w-16"
        >
          <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
        </button>

        <div
          ref={scrollerRef}
          {...dragProps}
          className={`hide-scrollbar flex w-full gap-4 overflow-x-auto overflow-y-hidden scroll-smooth px-5 py-2 select-none sm:gap-5 sm:px-8 md:px-12 lg:px-16 ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {items.map((item) => {
            const displayDate = formatShortReleaseDate(item);
            const resolvedImage =
              item.hasBackdrop === true
                ? item.backdropUrl
                : item.hasPoster === true
                  ? item.posterUrl
                  : item.hasBackdrop === undefined && item.hasPoster === undefined
                    ? item.backdropUrl || item.posterUrl
                    : null;
            const showImage = Boolean(resolvedImage) && !failedIds[item.id];
            return (
              <Link
                key={item.id}
                href={`/${item.type}/${item.id}`}
                className="group/card relative block w-[240px] shrink-0 sm:w-[275px] md:w-[305px]"
              >
                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-zinc-900">
                  {showImage && resolvedImage ? (
                    <img
                      src={resolvedImage}
                      alt={item.title}
                      loading="lazy"
                      onError={() =>
                        setFailedIds((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover/card:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 px-4 text-center">
                      <span className="line-clamp-2 text-xs font-semibold text-white/60">
                        {item.title}
                      </span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/60 to-transparent" />

                  {isComingSoon && (
                    <div className="pointer-events-none absolute inset-x-4 bottom-0 flex justify-center">
                      <span className="inline-flex items-center rounded-t-lg bg-[#49a326] px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-[0_-2px_12px_rgba(0,0,0,0.5)]">
                        COMING SOON
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 space-y-0.5 px-0.5">
                  <h3 className="truncate text-sm font-semibold text-white transition-colors group-hover/card:text-primary">
                    {item.title}
                  </h3>
                  {displayDate && (
                    <p className="flex items-center gap-1.5 text-xs text-white/55">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>{displayDate}</span>
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          aria-label={`Scroll ${title} right`}
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-gradient-to-l from-black via-black/80 to-transparent text-white opacity-0 transition-opacity duration-200 hover:opacity-100 group-hover/upcoming:opacity-100 md:w-16"
        >
          <ChevronRight className="h-8 w-8 drop-shadow-lg" />
        </button>
      </div>
    </section>
  );
}
