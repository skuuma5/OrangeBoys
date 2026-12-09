"use client"

import * as React from "react"
import type { CSSProperties, ReactNode, PointerEvent as ReactPointerEvent } from "react"
import styles from "./tilted-card.module.css"

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const smoothStep = (value: number) => {
  const t = clamp(value, 0, 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

type SpringState = Record<string, number>

function spring(state: SpringState, key: string, target: number, omega: number, damping: number, dt: number) {
  const velocity = `v${key}`
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
  const stepTime = dt / steps
  for (let index = 0; index < steps; index += 1) {
    state[velocity] += (omega * omega * (target - state[key]) - 2 * damping * omega * state[velocity]) * stepTime
    state[key] += state[velocity] * stepTime
  }
  if (Math.abs(target - state[key]) < 0.001 && Math.abs(state[velocity]) < 0.01) {
    state[key] = target
    state[velocity] = 0
    return false
  }
  return true
}

type TiltedCardLayerProps = {
  depth?: number
  className?: string
  children: ReactNode
}

export function TiltedCardLayer({ depth = 20, className = "", children }: TiltedCardLayerProps) {
  return (
    <div
      className={`${styles.layer} ${className}`}
      style={{ "--tc-depth": depth } as CSSProperties}
    >
      {children}
    </div>
  )
}

type TiltedCardProps = {
  label: string
  front: ReactNode
  backContent: ReactNode
  captionText?: string
  showTooltip?: boolean
  accentColor?: string
  flipBackLabel?: string
}

export function TiltedCard({
  label,
  front,
  backContent,
  captionText = "",
  showTooltip = false,
  accentColor = "#fb923c",
  flipBackLabel,
}: TiltedCardProps) {
  const [flipped, setFlipped] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const shadowRef = React.useRef<HTMLDivElement>(null)
  const tooltipRef = React.useRef<HTMLSpanElement>(null)
  const pointerStart = React.useRef<{ x: number; y: number } | null>(null)
  const dragged = React.useRef(false)
  const flippedRef = React.useRef(false)
  const wakeRef = React.useRef<(() => void) | null>(null)
  const pointerRef = React.useRef({ x: 0, y: 0, inside: false, mouse: false, pressed: false })
  const focusedRef = React.useRef(false)

  React.useEffect(() => {
    const root = rootRef.current
    const body = bodyRef.current
    const shadow = shadowRef.current
    if (!root || !body || !shadow) return

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const state: SpringState = {
      rx: 0, vrx: 0, ry: 0, vry: 0, lift: 0, vlift: 0,
      flip: 0, vflip: 0, press: 0, vpress: 0, opacity: reducedMotion ? 1 : 0,
    }
    const pointer = pointerRef.current
    let raf = 0
    let last = 0
    let visible = false
    let introStarted = reducedMotion
    let introAt = -1

    if (!reducedMotion) body.style.opacity = "0"

    const frame = (now: number) => {
      raf = 0
      if (!visible) return
      const dt = clamp((now - last) / 1000 || 0, 0, 0.05)
      last = now
      const hovering = pointer.inside && pointer.mouse
      const touching = pointer.pressed && !pointer.mouse
      const amplitude = reducedMotion ? 0 : 11
      const omega = reducedMotion ? 18 : 20 * Math.pow(0.2, 0.65)
      const damping = reducedMotion ? 0.9 : 1 - 0.3 * 0.65
      let busy = false

      if (!introStarted && introAt >= 0 && now >= introAt) introStarted = true
      const settled = introStarted || reducedMotion
      if (!settled) busy = true
      busy = spring(state, "rx", settled && hovering ? -pointer.y * amplitude : 0, omega, damping, dt) || busy
      busy = spring(state, "ry", settled && hovering ? pointer.x * amplitude : 0, omega, damping, dt) || busy
      busy = spring(state, "lift", hovering || touching || focusedRef.current ? 1 : 0, omega, 0.88, dt) || busy
      busy = spring(state, "flip", flippedRef.current ? 180 : 0, reducedMotion ? 18 : 9.5, 0.72, dt) || busy
      busy = spring(state, "press", pointer.pressed ? 1 : 0, 26, 0.8, dt) || busy

      if (settled && state.opacity < 1) {
        state.opacity = Math.min(1, state.opacity + dt / 0.45)
        busy = true
      }

      const radiansX = (state.rx * Math.PI) / 180
      const radiansY = (state.ry * Math.PI) / 180
      const yOffset = (settled ? 0 : 22 * (1 - smoothStep(state.opacity))) - 4 * state.lift
      const scale = 1 + (reducedMotion ? 0 : 0.04 * state.lift - 0.02 * state.press)
      body.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0) rotateX(${state.rx.toFixed(3)}deg) rotateY(${(state.ry + state.flip).toFixed(3)}deg) scale(${scale.toFixed(4)})`
      body.style.opacity = state.opacity < 1 ? smoothStep(state.opacity).toFixed(3) : ""
      body.style.setProperty("--tc-px", (Math.sin(radiansY) * 0.9).toFixed(4))
      body.style.setProperty("--tc-py", (-Math.sin(radiansX) * 0.9).toFixed(4))
      body.style.setProperty("--tc-gx", `${(50 + (state.ry / 11) * 46).toFixed(2)}%`)
      body.style.setProperty("--tc-gy", `${(50 - (state.rx / 11) * 46).toFixed(2)}%`)
      const energy = Math.min(1, Math.hypot(state.rx, state.ry) / 11)
      body.style.setProperty("--tc-glare", (0.35 * Math.max(state.lift, energy)).toFixed(3))
      root.dataset.active = hovering || touching || focusedRef.current ? "true" : "false"

      const flipFace = Math.abs(Math.cos((state.flip * Math.PI) / 180))
      const spread = scale * (0.86 + 0.04 * state.lift)
      shadow.style.transform = `translate3d(${(-Math.sin(radiansY) * 22).toFixed(2)}px, ${(12 + 16 * state.lift + Math.sin(radiansX) * 18).toFixed(2)}px, 0) scale(${(spread * (0.2 + 0.8 * flipFace)).toFixed(4)}, ${spread.toFixed(4)})`
      shadow.style.opacity = (0.45 * (0.6 + 0.4 * state.lift) * state.opacity).toFixed(3)

      if (busy && visible) raf = requestAnimationFrame(frame)
    }

    const wake = () => {
      if (raf || !visible) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    wakeRef.current = wake

    const onPointerUp = (event: PointerEvent) => {
      pointer.pressed = false
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") pointer.inside = false
      wake()
    }
    const onPointerCancel = () => {
      pointer.pressed = false
      pointer.inside = false
      wake()
    }
    const observer = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting)
      if (visible && !introStarted && introAt < 0) introAt = performance.now() + 80
      wake()
    })

    window.addEventListener("pointerup", onPointerUp, { passive: true })
    window.addEventListener("pointercancel", onPointerCancel, { passive: true })
    observer.observe(root)
    wake()

    return () => {
      cancelAnimationFrame(raf)
      wakeRef.current = null
      observer.disconnect()
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerCancel)
    }
  }, [])

  React.useEffect(() => {
    flippedRef.current = flipped
    wakeRef.current?.()
  }, [flipped])

  const trackPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current
    pointer.mouse = event.pointerType === "mouse" || event.pointerType === "pen"
    const bounds = event.currentTarget.getBoundingClientRect()
    pointer.x = clamp((event.clientX - bounds.left - bounds.width / 2) / Math.max(1, bounds.width / 2), -1, 1)
    pointer.y = clamp((event.clientY - bounds.top - bounds.height / 2) / Math.max(1, bounds.height / 2), -1, 1)
    if (tooltipRef.current && showTooltip && captionText) {
      const x = clamp(event.clientX - bounds.left + 12, 8, Math.max(8, bounds.width - 96))
      const y = clamp(event.clientY - bounds.top - 30, 8, Math.max(8, bounds.height - 36))
      tooltipRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      event.currentTarget.dataset.tooltipVisible = pointer.mouse && pointer.inside ? "true" : "false"
    }
    wakeRef.current?.()
  }

  const toggle = () => {
    if (dragged.current) {
      dragged.current = false
      return
    }
    setFlipped((value) => !value)
  }

  return (
    <div
      ref={rootRef}
      className={styles.card}
      style={{ "--tc-accent": accentColor } as CSSProperties}
      role="button"
      tabIndex={0}
      data-flipped={flipped ? "true" : "false"}
      aria-label={`${label}. ${flipped ? "Show front" : "Show top five anime"}`}
      aria-pressed={flipped}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          toggle()
        }
      }}
      onPointerEnter={(event) => {
        pointerRef.current.inside = true
        trackPointer(event)
      }}
      onPointerMove={(event) => {
        if (pointerStart.current) {
          const dx = event.clientX - pointerStart.current.x
          const dy = event.clientY - pointerStart.current.y
          if (Math.hypot(dx, dy) > 6) dragged.current = true
        }
        trackPointer(event)
      }}
      onPointerDown={(event) => {
        pointerStart.current = { x: event.clientX, y: event.clientY }
        dragged.current = false
        pointerRef.current.pressed = true
        pointerRef.current.inside = true
        trackPointer(event)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") {
          pointerRef.current.inside = false
          event.currentTarget.dataset.tooltipVisible = "false"
          wakeRef.current?.()
        }
      }}
      onPointerUp={() => {
        pointerStart.current = null
      }}
      onPointerCancel={() => {
        pointerStart.current = null
        dragged.current = true
      }}
      onFocus={() => {
        focusedRef.current = true
        wakeRef.current?.()
      }}
      onBlur={() => {
        focusedRef.current = false
        wakeRef.current?.()
      }}
    >
      <div ref={shadowRef} className={styles.shadow} aria-hidden="true" />
      <div ref={bodyRef} className={styles.body}>
        <div className={`${styles.face} ${styles.front}`} aria-hidden={flipped}>
          {front}
          <span className={styles.glare} aria-hidden="true" />
          <span className={styles.rim} aria-hidden="true" />
          <span className={styles.edge} aria-hidden="true" />
        </div>
        <div className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}>
          {backContent}
          <span className={styles.glare} aria-hidden="true" />
          <span className={styles.rim} aria-hidden="true" />
          <span className={styles.edge} aria-hidden="true" />
        </div>
      </div>
      {showTooltip && captionText ? (
        <span ref={tooltipRef} className={styles.tooltip} aria-hidden="true">
          {captionText}
        </span>
      ) : null}
    </div>
  )
}
