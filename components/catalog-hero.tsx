"use client";

import * as React from "react";
import Link from "next/link";
import { Info, Play, Plus, Star } from "lucide-react";
import type { Content } from "@/types";
import { AmbientBackdrop } from "./ambient-backdrop";

interface CatalogHeroProps {
  title: "Movies" | "Shows" | "Anime";
  items: Content[];
}

/**
 * Cinematic catalog hero matching Home's Hero behavior:
 * - Rotates through up to 7 featured TMDB items every 6s
 * - Displays real TMDB titleLogo when available (with clean text fallback)
 * - Shows rating, release year, genre, overview, Play & Info actions
 * - Renders category title ("Movies", "Shows", or "Anime") at the bottom of the Hero
 * - Reuses AmbientBackdrop with smooth bottom fade
 */
export function CatalogHero({ title, items }: CatalogHeroProps) {
  const slides = React.useMemo(() => items.slice(0, 7), [items]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const activeContent = slides[activeIndex];

  React.useEffect(() => {
    if (slides.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [slides.length]);

  if (!activeContent) {
    return (
      <section className="px-5 pt-28 sm:px-8 md:px-12 lg:px-16">
        <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl md:text-6xl">
          {title}
        </h1>
      </section>
    );
  }

  return (
    <section className="relative flex h-[90svh] min-h-[640px] w-full flex-col justify-end overflow-hidden sm:h-[92svh] lg:h-[94svh]">
      <AmbientBackdrop items={slides} activeIndex={activeIndex} fadeBottom />

      {/* Backdrop Image */}
      <div className="absolute inset-0">
        <img
          key={activeContent.id}
          src={activeContent.backdropUrl || activeContent.posterUrl}
          alt={activeContent.title}
          className="h-full w-full object-cover object-center transition-opacity duration-700"
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(5,5,5,.72)_0%,rgba(5,5,5,.40)_34%,rgba(5,5,5,.12)_60%,transparent_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-[#050505] via-[#050505]/65 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent" />
      </div>

      {/* Centered Featured Logo / Metadata + Bottom Category Title */}
      <div className="relative z-10 flex w-full flex-col justify-end gap-6 px-5 pb-6 pt-24 sm:px-8 md:px-12 lg:px-16">
        <div className="mx-auto flex max-w-2xl flex-col items-center space-y-3.5 text-center">
          <div className="flex min-h-14 items-center justify-center sm:min-h-16 md:min-h-20">
            {activeContent.titleLogo ? (
              <img
                src={activeContent.titleLogo}
                alt={activeContent.title}
                className="max-h-20 max-w-[280px] object-contain drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] sm:max-h-24 sm:max-w-[360px]"
              />
            ) : (
              <h2 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-5xl">
                {activeContent.title}
              </h2>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-white/90 sm:text-sm">
            {activeContent.rating > 0 && (
              <span className="flex items-center gap-1 font-bold text-white">
                <Star className="h-3.5 w-3.5 fill-white" />
                {activeContent.rating}
              </span>
            )}
            {activeContent.releaseDate && (
              <>
                <span className="text-white/40">•</span>
                <span>{activeContent.releaseDate}</span>
              </>
            )}
            {activeContent.genres?.length > 0 && (
              <>
                <span className="text-white/40">•</span>
                <span>{activeContent.genres.slice(0, 2).join(" • ")}</span>
              </>
            )}
          </div>

          {activeContent.description && (
            <p className="line-clamp-2 max-w-xl text-xs leading-relaxed text-white/80 sm:text-sm">
              {activeContent.description}
            </p>
          )}

          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href={`/${activeContent.type}/${activeContent.id}?play=1#player`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black transition-transform hover:scale-[1.03]"
            >
              <Play className="h-4 w-4 fill-black" />
              <span>Play</span>
            </Link>
            <Link
              href={`/${activeContent.type}/${activeContent.id}`}
              aria-label={`Add or view ${activeContent.title}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-black/45 px-3.5 text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20"
            >
              <Plus className="h-4 w-4" />
              <span className="h-3.5 w-px bg-white/20" />
              <Info className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Category Title + Slide Indicators at Bottom of Hero */}
        <div className="flex items-end justify-between gap-4 pt-2">
          <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl">
            {title}
          </h1>

          {slides.length > 1 && (
            <div className="hidden items-center gap-1.5 pb-2 md:flex">
              {slides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show ${slide.title}`}
                  onClick={() => setActiveIndex(index)}
                  className={`h-1 rounded-full transition-all duration-500 ${
                    index === activeIndex
                      ? "w-7 bg-white"
                      : "w-2 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
