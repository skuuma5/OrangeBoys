'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, type PanInfo } from 'framer-motion'
import { Plus } from 'lucide-react'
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
  onAddSlide?: (slide: CoverflowSlide) => void
  savingSlideId?: string | null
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

export default function WatchlistCoverflow({
  slides,
  onAddSlide,
  savingSlideId,
}: WatchlistCoverflowProps) {
  const TOTAL = slides.length
  const HALF  = Math.floor(TOTAL / 2)

  const [focus, setFocus]     = useState(HALF)
  const [maxSide, setMaxSide] = useState(3)
  const [cardWidth, setCardWidth] = useState(180)
  const [mounted, setMounted] = useState(false)

  const cardRef = useRef<HTMLDivElement | null>(null)
  const prevTotalRef = useRef(TOTAL)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (TOTAL === 0) return
    // When a brand new batch loads from empty/full refill, center focus; when shrinking, clamp.
    if (prevTotalRef.current === 0 && TOTAL > 1) {
      setFocus(Math.floor(TOTAL / 2))
    } else if (focus >= TOTAL) {
      setFocus(TOTAL - 1)
    }
    prevTotalRef.current = TOTAL
  }, [TOTAL, focus])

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
  }, [TOTAL])

  const step = useCallback((dir: 1 | -1) => {
    if (TOTAL <= 1) return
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

  const safeFocus = Math.min(focus, TOTAL - 1)

  return (
    <div className="flex w-full select-none flex-col items-center gap-6 overflow-hidden py-8">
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
            const offset    = visibleOffset(idx, safeFocus, TOTAL)
            const absOffset = Math.abs(offset)
            const hidden    = absOffset > maxSide
            const isFocus   = offset === 0
            const isSaving  = savingSlideId === slide.id

            const scale      = SCALE_BY_OFFSET[absOffset] ?? 0.55
            const rotateY    = -offset * ROTATION_PER_STEP
            const translateX = positions.get(offset) ?? 0
            const translateY = absOffset * ARC_Y

            const mountDelay = (HALF - absOffset) * STAGGER_MS
            const transition = mounted ? SPRING : { ...MOUNT_SPRING, delay: mountDelay }

            const breathDuration = 7 + idx * 0.6

            return (
              <motion.div
                key={slide.id}
                ref={idx === 0 ? cardRef : undefined}
                role="button"
                tabIndex={hidden ? -1 : 0}
                aria-label={slide.title}
                onClick={() => { if (!hidden && !isFocus) setFocus(idx) }}
                onKeyDown={(e) => {
                  if (!hidden && !isFocus && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    setFocus(idx)
                  }
                }}
                className="absolute aspect-[2/3] w-[clamp(140px,15vw,200px)] focus:outline-none"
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

                  {/* Top-right Add button on focused card */}
                  {isFocus && onAddSlide && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        onAddSlide(slide)
                      }}
                      aria-label={`Add ${slide.title} to My List`}
                      className="pointer-events-auto absolute right-2.5 top-2.5 z-20 inline-flex h-8 items-center gap-1 rounded-full border border-white/25 bg-black/75 px-3 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-all hover:border-primary hover:bg-primary disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isSaving ? 'Adding...' : 'Add'}</span>
                    </button>
                  )}

                  {/* Bottom gradient + title on focused card */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end px-3 pb-3 pt-10"
                    style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.80) 0%, rgba(0,0,0,0.5) 40%, transparent 100%)' }}
                  >
                    {isFocus && (
                      <Link
                        href={slide.href}
                        onPointerDown={(e) => e.stopPropagation()}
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
              </motion.div>
            )
          })
        })()}
      </motion.div>

      {/* Dot indicators */}
      <div className="flex items-center gap-1.5">
        {slides.map((slide, idx) => {
          const isCurrent = safeFocus === idx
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
