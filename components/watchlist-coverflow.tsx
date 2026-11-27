'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, type PanInfo } from 'framer-motion'
import Link from 'next/link'

export interface CoverflowSlide {
  id: string
  title: string
  image: string
  href: string
  type: string
}

interface WatchlistCoverflowProps {
  slides: CoverflowSlide[]
}

const SPRING      = { type: 'spring' as const, stiffness: 240, damping: 30 }
const MOUNT_SPRING = { type: 'spring' as const, stiffness: 180, damping: 18 }
const STAGGER_MS  = 0.09

const ROTATION_PER_STEP = 14
const ARC_Y             = 8
const GAP_PX            = 24
const SCALE_BY_OFFSET   = [1.0, 0.86, 0.73, 0.60]

function visibleOffset(cardIndex: number, focus: number, total: number) {
  const half = Math.floor(total / 2)
  let off = cardIndex - focus
  if (off > half) off -= total
  if (off < -half) off += total
  return off
}

function buildXPositions(scales: number[], baseWidth: number, gap: number) {
  const positions = new Map<number, number>()
  positions.set(0, 0)
  let cursor = 0
  for (let i = 1; i <= 3; i++) {
    const step = (scales[i - 1] / 2 + scales[i] / 2) * baseWidth + gap
    cursor += step
    positions.set(i, cursor)
    positions.set(-i, -cursor)
  }
  return positions
}

export default function WatchlistCoverflow({ slides }: WatchlistCoverflowProps) {
  const TOTAL = slides.length
  const HALF  = Math.floor(TOTAL / 2)

  const [focus, setFocus]     = useState(HALF)
  const [maxSide, setMaxSide] = useState(3)
  const [cardWidth, setCardWidth] = useState(180)
  const [mounted, setMounted] = useState(false)

  const cardRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq     = window.matchMedia('(min-width: 640px)')
    const apply  = () => setMaxSide(mq.matches ? 3 : 2)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const measure = () => {
      if (cardRef.current) {
        const w = cardRef.current.getBoundingClientRect().width
        if (w > 0) setCardWidth(w)
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (cardRef.current) ro.observe(cardRef.current)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  const step = useCallback((dir: 1 | -1) => {
    setFocus((cur) => (cur + dir + TOTAL) % TOTAL)
  }, [TOTAL])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [step])

  const handleDragEnd = useCallback((_: unknown, info: PanInfo) => {
    const { offset, velocity } = info
    if (offset.x < -80 || velocity.x < -500) step(1)
    else if (offset.x > 80 || velocity.x > 500) step(-1)
  }, [step])

  if (slides.length === 0) return null

  return (
    <div className="flex w-full select-none flex-col items-center gap-6 overflow-hidden py-10">
      <motion.div
        className="relative flex w-full items-center justify-center"
        style={{ perspective: '1400px', height: 'clamp(260px, 34vw, 360px)' }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={handleDragEnd}
      >
        {(() => {
          const positions = buildXPositions(SCALE_BY_OFFSET, cardWidth, GAP_PX)
          return slides.map((slide, idx) => {
            const offset    = visibleOffset(idx, focus, TOTAL)
            const absOffset = Math.abs(offset)
            const hidden    = absOffset > maxSide
            const isFocus   = offset === 0

            const scale      = SCALE_BY_OFFSET[absOffset] ?? 0.55
            const rotateY    = -offset * ROTATION_PER_STEP
            const translateX = positions.get(offset) ?? 0
            const translateY = absOffset * ARC_Y

            const mountDelay = (HALF - absOffset) * STAGGER_MS
            const transition = mounted ? SPRING : { ...MOUNT_SPRING, delay: mountDelay }

            const breathDuration = 7 + idx * 0.6

            return (
              <motion.button
                key={slide.id}
                ref={idx === 0 ? cardRef : undefined}
                type="button"
                aria-label={slide.title}
                onClick={() => { if (!hidden && !isFocus) setFocus(idx) }}
                className="absolute aspect-[2/3] w-[clamp(140px,15vw,200px)]"
                style={{
                  transformStyle: 'preserve-3d',
                  transformOrigin: 'center center',
                  pointerEvents: hidden ? 'none' : 'auto',
                  cursor: isFocus ? 'grab' : 'pointer',
                  zIndex: TOTAL - absOffset,
                }}
                initial={{ opacity: 0, scale: 0.4, y: 60, x: 0, rotateY: 0 }}
                animate={{
                  x: translateX,
                  y: translateY,
                  rotateY,
                  scale,
                  opacity: hidden ? 0 : 1,
                }}
                transition={transition}
                whileTap={isFocus ? { cursor: 'grabbing' } : undefined}
              >
                <motion.div
                  className="relative h-full w-full overflow-hidden rounded-[18px]"
                  style={{
                    boxShadow: isFocus
                      ? '0 32px 64px rgba(0,0,0,0.55), 0 12px 24px rgba(0,0,0,0.3)'
                      : '0 14px 32px rgba(0,0,0,0.35), 0 4px 10px rgba(0,0,0,0.2)',
                    ring: '1px solid rgba(255,255,255,0.08)',
                  }}
                  animate={{
                    y: [0, -10, 0, 8, 0],
                    rotate: [0, 1.2, 0, -1.2, 0],
                  }}
                  transition={{
                    duration: breathDuration,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <img
                    src={slide.image}
                    alt={slide.title}
                    loading="lazy"
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover"
                  />

                  {/* Bottom gradient + title on focused card */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end px-3 pb-3 pt-10"
                    style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.80) 0%, rgba(0,0,0,0.5) 40%, transparent 100%)' }}
                  >
                    {isFocus && (
                      <Link
                        href={slide.href}
                        onClick={(e) => e.stopPropagation()}
                        className="pointer-events-auto mt-1 inline-block"
                      >
                        <span
                          className="block text-center font-semibold leading-tight text-white"
                          style={{ fontSize: 'clamp(0.75rem, 1vw, 1rem)', textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}
                        >
                          {slide.title}
                        </span>
                        <span className="mt-0.5 block text-center text-[10px] uppercase tracking-wider text-white/50">
                          {slide.type === 'series' ? 'TV Show' : slide.type}
                        </span>
                      </Link>
                    )}
                  </div>

                  {/* Orange ring on focused card */}
                  {isFocus && (
                    <div className="pointer-events-none absolute inset-0 rounded-[18px] ring-2 ring-primary/60" />
                  )}
                </motion.div>
              </motion.button>
            )
          })
        })()}
      </motion.div>

      {/* Dot indicators */}
      <div className="flex items-center gap-1.5">
        {slides.map((slide, idx) => {
          const isCurrent = focus === idx
          return (
            <motion.button
              key={slide.id}
              type="button"
              aria-label={`Focus ${slide.title}`}
              onClick={() => setFocus(idx)}
              animate={{ width: isCurrent ? 20 : 6, opacity: isCurrent ? 1 : 0.3 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="h-1.5 rounded-full bg-white"
            />
          )
        })}
      </div>
    </div>
  )
}
