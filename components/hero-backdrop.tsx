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
      <AmbientBackdrop items={slides} activeIndex={activeIndex} fadeBottom />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(to bottom, black 0%, black 60%, rgba(0,0,0,0.78) 76%, rgba(0,0,0,0.34) 89%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 60%, rgba(0,0,0,0.78) 76%, rgba(0,0,0,0.34) 89%, transparent 100%)",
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

        {/* Soft bottom atmospheric blur transition (CineJoy-style edge melt) */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%] backdrop-blur-[10px]"
          style={{
            maskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.7) 42%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to top, black 0%, rgba(0,0,0,0.7) 42%, transparent 100%)",
          }}
        />

        <div className={`absolute inset-0 ${sideGradientClass}`} />
        <div className="absolute inset-x-0 bottom-0 h-[52%] bg-[linear-gradient(to_top,#050505_0%,rgba(5,5,5,0.92)_16%,rgba(5,5,5,0.62)_40%,rgba(5,5,5,0.22)_72%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/25 to-transparent" />
      </div>
    </>
  )
}
