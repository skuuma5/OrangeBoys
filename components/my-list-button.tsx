"use client"

import * as React from "react"
import { Check, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  WATCHLIST_UPDATED_EVENT,
  removeFromWatchlist,
  saveToWatchlist,
} from "@/lib/watchlist-client"
import {
  getWatchlistCategoryMeta,
  normalizeWatchlistStatus,
  type WatchlistStatus,
} from "@/lib/watchlist-status"
import { WatchStatusDropdown } from "@/components/watch-status-dropdown"

interface MyListButtonProps {
  tmdbId: string
  type: "movie" | "series" | "anime"
  title: string
  description?: string
  releaseDate?: string
  rating?: number
  duration?: string
  backdropUrl?: string
  posterUrl?: string
}

export function MyListButton(props: MyListButtonProps) {
  const router = useRouter()
  const [currentStatus, setCurrentStatus] =
    React.useState<WatchlistStatus | null>(null)
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    let active = true
    fetch("/api/watchlist", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (!active) return
        const match = (data.items || []).find(
          (item: any) =>
            (item.tmdbId === props.tmdbId || item.id === props.tmdbId) &&
            item.type === props.type
        )
        setCurrentStatus(
          match ? normalizeWatchlistStatus(match.watchStatus || match.status) : null
        )
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [props.tmdbId, props.type])

  React.useEffect(() => {
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { tmdbId?: string; type?: string; status?: WatchlistStatus | null }
        | undefined
      if (detail?.tmdbId === props.tmdbId && detail?.type === props.type) {
        setCurrentStatus(detail.status ?? null)
      }
    }
    window.addEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
  }, [props.tmdbId, props.type])

  React.useEffect(() => {
    if (!open) return
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Element | null
      if (target?.closest('[data-watch-status-menu="true"]')) return
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    window.addEventListener("keydown", handleEscape)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
      window.removeEventListener("keydown", handleEscape)
    }
  }, [open])

  const handleSelectStatus = async (status: WatchlistStatus) => {
    setLoading(true)
    const result = await saveToWatchlist(
      {
        id: props.tmdbId,
        type: props.type,
        title: props.title,
        description: props.description,
        releaseDate: props.releaseDate,
        rating: props.rating,
        duration: props.duration,
        backdropUrl: props.backdropUrl,
        posterUrl: props.posterUrl,
      },
      status
    )
    setLoading(false)

    if (!result.ok) {
      if (result.unauthorized) {
        window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`
      }
      return
    }

    setCurrentStatus(result.status)
    setOpen(false)
    router.refresh()
  }

  const handleRemove = async () => {
    setLoading(true)
    const result = await removeFromWatchlist(props.tmdbId, props.type)
    setLoading(false)

    if (!result.ok) {
      if (result.unauthorized) {
        window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`
      }
      return
    }

    setCurrentStatus(null)
    setOpen(false)
    router.refresh()
  }

  const activeCategoryLabel = currentStatus
    ? getWatchlistCategoryMeta(currentStatus).label
    : null

  return (
    <div ref={containerRef} className="relative z-30">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={loading}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          activeCategoryLabel
            ? `In My List (${activeCategoryLabel}) — change category`
            : "Add to My List"
        }
        title={activeCategoryLabel ? `Saved in ${activeCategoryLabel}` : "Add to My List"}
        className={`flex h-12 w-12 items-center justify-center rounded-full backdrop-blur-md transition disabled:opacity-60 ${
          currentStatus
            ? "bg-primary text-white"
            : "bg-white/10 text-white hover:bg-white/20"
        }`}
      >
        {currentStatus ? (
          <Check className="h-5 w-5" />
        ) : (
          <Plus className="h-5 w-5" />
        )}
      </button>

      <WatchStatusDropdown
        open={open}
        currentStatus={currentStatus}
        loading={loading}
        onSelect={handleSelectStatus}
        onRemove={handleRemove}
        anchorRef={containerRef}
      />
    </div>
  )
}
