"use client"

import * as React from "react"
import { Content } from "@/types"
import { Play, Star, Info, ChevronDown } from "lucide-react"
import Link from "next/link"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import { QuickAddButton } from "@/components/quick-add-button"
import { WatchStatusDropdown } from "@/components/watch-status-dropdown"
import {
  getWatchlistCategoryMeta,
  type WatchlistStatus,
} from "@/lib/watchlist-status"

interface ContentCardProps {
  content: Content
  hideAddAction?: boolean
  onStatusChange?: (content: Content, status: WatchlistStatus) => void
  onRemoveItem?: (content: Content) => void
}

export function ContentCard({
  content,
  hideAddAction = false,
  onStatusChange,
  onRemoveItem,
}: ContentCardProps) {
  const router = useRouter()
  const detailsUrl = `/${content.type}/${content.id}`
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuContainerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    window.addEventListener("keydown", handleEscape)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
      window.removeEventListener("keydown", handleEscape)
    }
  }, [menuOpen])

  const currentStatus = content.watchStatus ?? null
  const categoryLabel = currentStatus
    ? getWatchlistCategoryMeta(currentStatus).label
    : null

  return (
    <motion.div
      onClick={() => router.push(detailsUrl)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") router.push(detailsUrl)
      }}
      role="link"
      tabIndex={0}
      whileHover={menuOpen ? undefined : { scale: 1.05 }}
      transition={{ duration: 0.2 }}
      className={`group relative aspect-[2/3] w-full rounded-xl bg-zinc-900 shadow-lg cursor-pointer ${
        menuOpen ? "z-40" : ""
      }`}
    >
      {/* Clipped poster + hover overlay layer */}
      <div className="relative h-full w-full overflow-hidden rounded-xl">
        <img
          src={content.posterUrl}
          alt={content.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />

        {/* Overlay on Hover */}
        <div
          className={`absolute inset-0 z-10 flex flex-col justify-end bg-gradient-to-t from-black via-black/60 to-transparent p-4 transition-opacity duration-300 ${
            menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-white line-clamp-1">
              {content.title}
            </h3>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-gray-300">
                <span className="flex items-center gap-0.5 text-orange-400">
                  <Star className="h-3 w-3 fill-current" />
                  {content.rating}
                </span>
                <span>•</span>
                <span>{content.releaseDate}</span>
                <span>•</span>
                <span className="uppercase">{content.type}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Link
                href={`${detailsUrl}?play=1#player`}
                onClick={(event) => event.stopPropagation()}
                aria-label={`Play ${content.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform hover:scale-110"
              >
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </Link>
              {!hideAddAction && (
                <QuickAddButton
                  item={content}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md transition-transform hover:scale-110 hover:bg-white/30"
                />
              )}
              <Link
                href={detailsUrl}
                onClick={(event) => event.stopPropagation()}
                aria-label={`View ${content.title} details`}
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition-transform hover:scale-110 hover:bg-white/20"
              >
                <Info className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Badges */}
        <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
          {content.rating > 8.5 && (
            <span className="bg-primary/90 px-1.5 py-0.5 text-[8px] font-bold text-white rounded backdrop-blur-sm">
              TOP RATED
            </span>
          )}
        </div>
      </div>

      {/* Category switcher for items already in My List (outside overflow-hidden so dropdown never clips) */}
      {onStatusChange && (
        <div
          ref={menuContainerRef}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          className="absolute right-2 top-2 z-30"
        >
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              setMenuOpen((prev) => !prev)
            }}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Move ${content.title} category (${categoryLabel || "Want to Watch"})`}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2.5 text-[10px] font-semibold text-white backdrop-blur-md transition hover:border-primary hover:bg-primary/90"
          >
            <span className="max-w-[82px] truncate">{categoryLabel || "Move"}</span>
            <ChevronDown className="h-3 w-3 shrink-0" />
          </button>

          <WatchStatusDropdown
            open={menuOpen}
            currentStatus={currentStatus}
            align="right"
            onSelect={(nextStatus) => {
              setMenuOpen(false)
              onStatusChange(content, nextStatus)
            }}
            onRemove={
              onRemoveItem
                ? () => {
                    setMenuOpen(false)
                    onRemoveItem(content)
                  }
                : undefined
            }
          />
        </div>
      )}
    </motion.div>
  )
}
