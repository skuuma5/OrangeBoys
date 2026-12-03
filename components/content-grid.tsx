"use client"

import * as React from "react"
import { Content } from "@/types"
import { ContentCard } from "./content-card"
import { Loader2 } from "lucide-react"
import type { WatchlistStatus } from "@/lib/watchlist-status"

interface ContentGridProps {
  items: Content[]
  mediaType?: "movie" | "tv" | "anime"
  category?: string
  genre?: string
  sort?: string
  year?: string
  hideAddAction?: boolean
  onStatusChange?: (content: Content, status: WatchlistStatus) => void
  onRemoveItem?: (content: Content) => void
}

export function ContentGrid({
  items,
  mediaType,
  category,
  genre,
  sort,
  year,
  hideAddAction = false,
  onStatusChange,
  onRemoveItem,
}: ContentGridProps) {
  const [contentList, setContentList] = React.useState<Content[]>(items)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const isInfinite = Boolean(mediaType || category)
  const [hasMore, setHasMore] = React.useState(isInfinite && items.length >= 10)
  const observerTarget = React.useRef<HTMLDivElement>(null)

  // When initial items or filter parameters change, reset the list
  React.useEffect(() => {
    setContentList(items)
    setPage(1)
    setHasMore(Boolean(mediaType || category) && items.length >= 10)
    setLoading(false)
  }, [items, mediaType, category, genre, sort, year])

  const loadMore = React.useCallback(async () => {
    if (loading || !hasMore || !isInfinite) return
    setLoading(true)

    try {
      const nextPage = page + 1
      const params = new URLSearchParams({
        page: String(nextPage),
      })
      if (mediaType) params.set("mediaType", mediaType)
      if (category) params.set("category", category)
      if (genre) params.set("genre", genre)
      if (sort) params.set("sort", sort)
      if (year) params.set("year", year)

      const res = await fetch(`/api/catalog?${params.toString()}`)
      if (!res.ok) throw new Error("Failed to fetch")
      const data = await res.json()

      if (data.items && data.items.length > 0) {
        setContentList((prev) => {
          const existingIds = new Set(prev.map((i) => i.id))
          const newItems = data.items.filter((i: Content) => !existingIds.has(i.id))
          return [...prev, ...newItems]
        })
        setPage(nextPage)
        if (data.items.length < 10) {
          setHasMore(false)
        }
      } else {
        setHasMore(false)
      }
    } catch (err) {
      console.error("Error loading more content:", err)
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [loading, hasMore, isInfinite, page, mediaType, category, genre, sort, year])

  React.useEffect(() => {
    if (!hasMore || loading || !isInfinite) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore()
        }
      },
      { rootMargin: "600px" }
    )

    const target = observerTarget.current
    if (target) observer.observe(target)

    return () => {
      if (target) observer.unobserve(target)
    }
  }, [loadMore, hasMore, loading, isInfinite])

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {contentList.map((item) => (
          <ContentCard
            key={`${item.type}-${item.id}`}
            content={item}
            hideAddAction={hideAddAction}
            onStatusChange={onStatusChange}
            onRemoveItem={onRemoveItem}
          />
        ))}
      </div>

      {/* Sentinel for IntersectionObserver */}
      {hasMore && isInfinite && <div ref={observerTarget} className="h-10 w-full" />}

      {/* Loading indicator */}
      {loading && (
        <div className="flex items-center justify-center py-6">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/80 px-4 py-2 text-xs font-semibold text-orange-400 backdrop-blur-md">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>Loading more titles...</span>
          </div>
        </div>
      )}
    </div>
  )
}
