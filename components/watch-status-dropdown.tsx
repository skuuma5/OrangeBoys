"use client"

import * as React from "react"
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
  className?: string
}

/**
 * Four-category watch-status selector inspired by Anime Slayer, styled in
 * OrangeBoys' dark glassmorphism palette.
 */
export function WatchStatusDropdown({
  open,
  currentStatus,
  loading = false,
  onSelect,
  onRemove,
  align = "left",
  className,
}: WatchStatusDropdownProps) {
  if (!open) return null

  return (
    <div
      role="menu"
      aria-label="Choose watch list category"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      className={cn(
        "absolute top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-xl",
        align === "right" ? "right-0" : "left-0",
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
}
