"use client";

import * as React from "react";
import type { Content } from "@/types";

interface AmbientBackdropProps {
  items: Content[];
  activeIndex?: number;
  fadeBottom?: boolean;
}

/**
 * Shared Home-page ambient animated background.
 * Cycles through up to 7 items every 6 seconds behind page content without blocking interactions.
 */
export function AmbientBackdrop({
  items,
  activeIndex,
  fadeBottom = false,
}: AmbientBackdropProps) {
  const slides = React.useMemo(() => items.slice(0, 7), [items]);
  const [internalIndex, setInternalIndex] = React.useState(0);

  React.useEffect(() => {
    if (typeof activeIndex === "number" || slides.length < 2) return;
    const interval = window.setInterval(() => {
      setInternalIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [activeIndex, slides.length]);

  const current =
    slides[
      typeof activeIndex === "number"
        ? activeIndex % Math.max(1, slides.length)
        : internalIndex % Math.max(1, slides.length)
    ];

  if (!current) return null;

  return (
    <div
      key={`site-bg-${current.id}`}
      style={
        fadeBottom
          ? {
              maskImage:
                "linear-gradient(to bottom, black 55%, rgba(0,0,0,0.45) 82%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, black 55%, rgba(0,0,0,0.45) 82%, transparent 100%)",
            }
          : undefined
      }
      className="pointer-events-none fixed inset-0 -z-20 h-[100dvh] w-screen overflow-hidden"
    >
      <img
        src={current.backdropUrl || current.posterUrl}
        alt=""
        aria-hidden="true"
        className="h-full w-full object-cover object-center opacity-[0.12] blur-[42px] saturate-[1.05] brightness-[0.85] transition-opacity duration-700"
      />
      {fadeBottom && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black via-black/75 to-transparent" />
      )}
    </div>
  );
}
