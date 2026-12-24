"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Check, Trash2 } from "lucide-react"
import {
  WATCHLIST_CATEGORIES,
  type WatchlistStatus,
} from "@/lib/watchlist-status"
import { cn } from "@/lib/utils"

interface WatchStatusDropdownProps {
  open: boolean
  currentStatus: WatchlistStatus | null
  loading?: boolean
  onSelect: (status: WatchlistStatus) => void
  onRemove?: () => void
  align?: "left" | "right"
  anchorRef?: React.RefObject<HTMLElement | null>
  className?: string
}

/**
 * Four-category watch-status selector styled in OrangeBoys' dark glassmorphism
 * palette. Portaled to document.body and clamped to the viewport so it never
 * clips off screen edges or renders underneath neighboring sections.
 */
export function WatchStatusDropdown({
  open,
  currentStatus,
  loading = false,
  onSelect,
  onRemove,
  align = "left",
  anchorRef,
  className,
}: WatchStatusDropdownProps) {
  const placeholderRef = React.useRef<HTMLSpanElement>(null)
  const menuRef = React.useRef<HTMLDivElement>(null)
  const [coords, setCoords] = React.useState<{ top: number; left: number } | null>(
    null
  )

  const updatePosition = React.useCallback(() => {
    const anchor = anchorRef?.current ?? placeholderRef.current?.parentElement
    const menu = menuRef.current
    if (!anchor || !menu) return

    const anchorRect = anchor.getBoundingClientRect()
    const menuRect = menu.getBoundingClientRect()
    const margin = 12
    const gap = 8

    const menuWidth = menuRect.width || 240
    const menuHeight = menuRect.height || 240

    let left =
      align === "right" ? anchorRect.right - menuWidth : anchorRect.left
    left = Math.max(
      margin,
      Math.min(left, window.innerWidth - menuWidth - margin)
    )

    let top = anchorRect.bottom + gap
    if (
      top + menuHeight > window.innerHeight - margin &&
      anchorRect.top - menuHeight - gap >= margin
    ) {
      top = anchorRect.top - menuHeight - gap
    } else {
      top = Math.max(
        margin,
        Math.min(top, window.innerHeight - menuHeight - margin)
      )
    }

    setCoords({ top, left })
  }, [align, anchorRef])

  React.useLayoutEffect(() => {
    if (!open) {
      setCoords(null)
      return
    }
    updatePosition()
    const raf = window.requestAnimationFrame(updatePosition)
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
    }
  }, [open, updatePosition])

  if (!open) return null

  const menu = (
    <div
      ref={menuRef}
      data-watch-status-menu="true"
      role="menu"
      aria-label="Choose watch list category"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      style={
        coords
          ? { top: `${coords.top}px`, left: `${coords.left}px` }
          : { top: "-9999px", left: "-9999px" }
      }
      className={cn(
        "fixed z-[100] w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-xl",
        className
      )}
    >
      <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/45">
        Save to My List
      </div>
      <div className="space-y-0.5">
        {WATCHLIST_CATEGORIES.map((category) => {
          const isSelected = currentStatus === category.value
          return (
            <button
              key={category.value}
              type="button"
              role="menuitemradio"
              aria-checked={isSelected}
              disabled={loading}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onSelect(category.value)
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors disabled:opacity-60",
                isSelected
                  ? "bg-primary/20 text-white"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="truncate text-xs font-semibold leading-tight">
                {category.label}
              </span>
              {isSelected && (
                <Check className="h-4 w-4 shrink-0 text-primary" />
              )}
            </button>
          )
        })}
      </div>

      {currentStatus && onRemove && (
        <div className="mt-1 border-t border-white/10 pt-1">
          <button
            type="button"
            role="menuitem"
            disabled={loading}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onRemove()
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove from My List</span>
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      <span ref={placeholderRef} className="hidden" aria-hidden="true" />
      {typeof document !== "undefined" ? createPortal(menu, document.body) : null}
    </>
  )
}
