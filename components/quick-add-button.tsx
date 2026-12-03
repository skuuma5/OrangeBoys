"use client"

import * as React from "react"
import { Check, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  WATCHLIST_UPDATED_EVENT,
  saveToWatchlist,
  type QuickAddPayload,
} from "@/lib/watchlist-client"
import { cn } from "@/lib/utils"

interface QuickAddButtonProps {
  item: QuickAddPayload
  className?: string
  iconClassName?: string
  ariaLabel?: string
}

/**
 * One-click Quick Add button for cards and heroes: immediately saves the
 * title to "Want to Watch" without opening a dropdown.
 */
export function QuickAddButton({
  item,
  className,
  iconClassName = "h-4 w-4",
  ariaLabel,
}: QuickAddButtonProps) {
  const router = useRouter()
  const [saved, setSaved] = React.useState(false)
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    setSaved(false)
  }, [item.id, item.type])

  React.useEffect(() => {
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { tmdbId?: string; type?: string; status?: string | null }
        | undefined
      if (detail?.tmdbId === item.id && detail?.type === item.type) {
        setSaved(Boolean(detail.status))
      }
    }
    window.addEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
  }, [item.id, item.type])

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (loading || saved) return

    setLoading(true)
    const result = await saveToWatchlist(item, "WANT_TO_WATCH")
    setLoading(false)

    if (!result.ok) {
      if (result.unauthorized) {
        router.push(
          `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`
        )
      }
      return
    }

    setSaved(true)
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-label={
        saved
          ? `${item.title} added to Want to Watch`
          : ariaLabel || `Add ${item.title} to Want to Watch`
      }
      title={saved ? "Added to Want to Watch" : "Add to Want to Watch"}
      className={cn(
        className,
        saved && "!bg-primary !text-white !border-primary"
      )}
    >
      {saved ? (
        <Check className={iconClassName} />
      ) : (
        <Plus className={iconClassName} />
      )}
    </button>
  )
}
