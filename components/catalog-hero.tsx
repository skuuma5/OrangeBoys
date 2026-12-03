"use client";

import * as React from "react";
import Link from "next/link";
import { Info, Play, Star } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { Content } from "@/types";
import { HeroBackdropStage, HERO_EASE_OUT_EXPO } from "./hero-backdrop";
import { QuickAddButton } from "./quick-add-button";

interface CatalogHeroProps {
  title: "Movies" | "Shows" | "Anime";
  items: Content[];
}

/**
 * Cinematic catalog hero matching Home's Hero behavior:
 * - Rotates through up to 7 featured TMDB items every 6s
 * - Displays larger TMDB titleLogo when available (with clean text fallback)
 * - Animates logo, metadata, and overview while keeping Play/+ /Info buttons fixed
 * - Renders category title ("Movies", "Shows", or "Anime") at the bottom over a CineJoy-style blurred fade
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
    <section className="relative z-0 flex h-[96svh] min-h-[700px] w-full flex-col justify-end sm:h-[98svh] lg:h-[100svh]">
      <HeroBackdropStage
        slides={slides}
        activeIndex={activeIndex}
        activeContent={activeContent}
        sideGradientClass="bg-[linear-gradient(to_right,rgba(5,5,5,.72)_0%,rgba(5,5,5,.40)_34%,rgba(5,5,5,.12)_60%,transparent_100%)]"
      />

      {/* Centered Featured Logo / Metadata + Stationary Buttons + Bottom Category Title */}
      <div className="relative z-10 flex w-full flex-col justify-end gap-6 px-5 pb-10 pt-24 sm:px-8 sm:pb-12 md:px-12 lg:px-16">
        <div className="mx-auto flex max-w-2xl flex-col items-center space-y-3.5 text-center">
          <div className="flex min-h-[180px] flex-col items-center justify-end sm:min-h-[210px] md:min-h-[230px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeContent.id}
                className="flex flex-col items-center space-y-3.5 text-center"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                  transition={{ duration: 0.6, delay: 0.04, ease: HERO_EASE_OUT_EXPO }}
                  className="flex min-h-16 items-center justify-center sm:min-h-20 md:min-h-24"
                >
                  {activeContent.titleLogo ? (
                    <img
                      src={activeContent.titleLogo}
                      alt={activeContent.title}
                      className="max-h-24 max-w-[300px] object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)] sm:max-h-28 sm:max-w-[400px] md:max-h-32 md:max-w-[460px]"
                    />
                  ) : (
                    <h2 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-5xl">
                      {activeContent.title}
                    </h2>
                  )}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.5, delay: 0.14, ease: HERO_EASE_OUT_EXPO }}
                  className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-white/90 sm:text-sm"
                >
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
                </motion.div>

                {activeContent.description && (
                  <motion.p
                    initial={{ opacity: 0, y: 16, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.55, delay: 0.22, ease: HERO_EASE_OUT_EXPO }}
                    className="line-clamp-2 max-w-xl text-xs leading-relaxed text-white/80 sm:text-sm"
                  >
                    {activeContent.description}
                  </motion.p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Stationary Action Buttons */}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href={`/${activeContent.type}/${activeContent.id}?play=1#player`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black transition-transform hover:scale-[1.03]"
            >
              <Play className="h-4 w-4 fill-black" />
              <span>Play</span>
            </Link>
            <div className="inline-flex h-10 items-center justify-center gap-1 rounded-full bg-black/45 px-2 text-white ring-1 ring-white/20 backdrop-blur-md">
              <QuickAddButton
                item={activeContent}
                iconClassName="h-4 w-4"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/20"
              />
              <span className="h-3.5 w-px bg-white/20" />
              <Link
                href={`/${activeContent.type}/${activeContent.id}`}
                aria-label={`View ${activeContent.title}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/20"
              >
                <Info className="h-4 w-4" />
              </Link>
            </div>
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
