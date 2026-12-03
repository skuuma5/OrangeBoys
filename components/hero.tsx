"use client"

import * as React from "react"
import { Play, Info, Star } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { Content } from "@/types"
import Link from "next/link"
import { HeroBackdropStage, HERO_EASE_OUT_EXPO } from "./hero-backdrop"
import { QuickAddButton } from "./quick-add-button"

interface HeroProps {
  content: Content
  items?: Content[]
}

export function Hero({ content, items = [content] }: HeroProps) {
  const slides = items.length > 0 ? items.slice(0, 7) : [content]
  const [activeIndex, setActiveIndex] = React.useState(0)
  const activeContent = slides[activeIndex] || content

  React.useEffect(() => {
    if (slides.length < 2) return
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length)
    }, 6000)
    return () => window.clearInterval(interval)
  }, [slides.length])

  return (
    <div className="relative z-0 h-[96svh] min-h-[700px] w-full sm:h-[98svh] lg:h-[100svh]">
      <HeroBackdropStage
        slides={slides}
        activeIndex={activeIndex}
        activeContent={activeContent}
      />

      {/* Content Info */}
      <div className="relative z-10 mx-auto flex h-full w-full flex-col justify-end px-5 pb-32 pt-24 sm:px-8 sm:pb-36 md:px-12 md:pb-40 lg:px-16 lg:pb-44">
        <div className="max-w-xl space-y-4 md:max-w-2xl md:space-y-5">
          {/* Animated Logo, Metadata & Description */}
          <div className="flex min-h-[210px] flex-col justify-end sm:min-h-[245px] md:min-h-[270px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeContent.id}
                className="space-y-4 md:space-y-5"
              >
                <motion.h1
                  initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                  transition={{ duration: 0.6, delay: 0.04, ease: HERO_EASE_OUT_EXPO }}
                  className="flex min-h-14 max-w-3xl items-center text-4xl font-black leading-[0.95] tracking-tight text-white sm:min-h-16 sm:text-5xl md:min-h-24 md:text-6xl lg:min-h-28 lg:text-7xl"
                >
                  {activeContent.titleLogo ? (
                    <img
                      src={activeContent.titleLogo}
                      alt={activeContent.title}
                      className="max-h-24 max-w-[90%] object-contain object-left drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)] sm:max-h-28 md:max-h-32 lg:max-h-36"
                    />
                  ) : (
                    activeContent.title
                  )}
                </motion.h1>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.5, delay: 0.14, ease: HERO_EASE_OUT_EXPO }}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/90 md:text-base"
                >
                  <span className="flex items-center gap-1 font-bold text-white">
                    <Star className="h-4 w-4 fill-white" />
                    {activeContent.rating}/10
                  </span>
                  <span>{activeContent.releaseDate}</span>
                  <span>•</span>
                  <span>{activeContent.genres.join(" • ")}</span>
                </motion.div>

                <motion.p
                  initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.55, delay: 0.22, ease: HERO_EASE_OUT_EXPO }}
                  className="line-clamp-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base md:text-lg"
                >
                  {activeContent.description}
                </motion.p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Stationary Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <Link href={`/${activeContent.type}/${activeContent.id}?play=1#player`} className="flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-base font-bold text-black transition-transform hover:scale-[1.03] sm:px-7">
              <Play className="h-5 w-5 fill-black" />
              Play
            </Link>
            <QuickAddButton
              item={activeContent}
              iconClassName="h-5 w-5"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-black/35 text-white ring-1 ring-white/25 backdrop-blur-md transition-all hover:bg-white/20"
            />
            <Link href={`/${activeContent.type}/${activeContent.id}`} aria-label="More information" className="flex h-12 w-12 items-center justify-center rounded-full bg-black/35 text-white ring-1 ring-white/25 backdrop-blur-md transition-all hover:bg-white/20">
              <Info className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="absolute bottom-36 right-8 z-10 hidden items-center gap-2 sm:bottom-40 md:flex lg:bottom-44 lg:right-12">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            aria-label={`Show ${slide.title}`}
            onClick={() => setActiveIndex(index)}
            className={`h-1 rounded-full transition-all duration-500 ${index === activeIndex ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/70"}`}
          />
        ))}
      </div>
    </div>
  )
}
