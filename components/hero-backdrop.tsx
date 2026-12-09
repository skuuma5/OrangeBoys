"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"
import type { Content } from "@/types"
import { AmbientBackdrop } from "./ambient-backdrop"

export const HERO_EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1]

interface HeroBackdropStageProps {
  slides: Content[]
  activeIndex: number
  activeContent: Content
  sideGradientClass?: string
}

/**
 * Shared full-bleed hero backdrop with CineJoy-style bottom blur melt and smooth slide crossfade.
 */
export function HeroBackdropStage({
  slides,
  activeIndex,
  activeContent,
  sideGradientClass = "bg-[linear-gradient(to_right,rgba(5,5,5,.88)_0%,rgba(5,5,5,.70)_28%,rgba(5,5,5,.36)_48%,rgba(5,5,5,.08)_68%,transparent_100%)]",
}: HeroBackdropStageProps) {
  return (
    <>
      <AmbientBackdrop items={slides} activeIndex={activeIndex} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(to bottom, black 0%, black 42%, rgba(0,0,0,0.75) 62%, rgba(0,0,0,0.32) 78%, transparent 90%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 42%, rgba(0,0,0,0.75) 62%, rgba(0,0,0,0.32) 78%, transparent 90%, transparent 100%)",
          }}
        >
          <AnimatePresence mode="sync" initial={false}>
            <motion.img
              key={activeContent.id}
              src={activeContent.backdropUrl || activeContent.posterUrl}
              alt={activeContent.title}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: HERO_EASE_OUT_EXPO }}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          </AnimatePresence>
        </div>

        {/* Soft bottom atmospheric blur transition feathered to transparent well before the bottom edge */}
        <div
          className="absolute inset-x-0 bottom-0 h-[44%] backdrop-blur-[20px]"
          style={{
            maskImage:
              "linear-gradient(to top, transparent 0%, transparent 14%, rgba(0,0,0,0.85) 34%, rgba(0,0,0,0.85) 56%, rgba(0,0,0,0.38) 80%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to top, transparent 0%, transparent 14%, rgba(0,0,0,0.85) 34%, rgba(0,0,0,0.85) 56%, rgba(0,0,0,0.38) 80%, transparent 100%)",
          }}
        />

        <div
          className={`absolute inset-0 ${sideGradientClass}`}
          style={{
            maskImage:
              "linear-gradient(to bottom, black 0%, black 52%, rgba(0,0,0,0.45) 76%, transparent 90%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 52%, rgba(0,0,0,0.45) 76%, transparent 90%, transparent 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-[46%] bg-[linear-gradient(to_top,transparent_0%,transparent_12%,rgba(5,5,5,0.28)_34%,rgba(5,5,5,0.14)_66%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/25 to-transparent" />
      </div>
    </>
  )
}
