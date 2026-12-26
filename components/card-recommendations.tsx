"use client"

import React, { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Star, ChevronRight } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

interface RecommendationItem {
  id: number
  title: string
  posterUrl: string
  rating: number
  type: string
}

interface CardRecommendationsProps {
  contentId: number
  contentType: string
  contentTitle: string
}

/**
 * Lazy-fetched hover recommendations popup.
 * Fetches /api/recommendations?id=...&type=... on first hover, then caches.
 * Renders a small floating card with 3 similar titles.
 */
export function CardRecommendations({ contentId, contentType, contentTitle }: CardRecommendationsProps) {
  const [items, setItems] = useState<RecommendationItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const fetchedRef = useRef(false)

  // Trigger fetch on first hover
  const handleHover = async () => {
    if (fetchedRef.current) return
    fetchedRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/recommendations?id=${contentId}&type=${contentType}`)
      if (res.ok) {
        const data = await res.json()
        setItems(data.items ?? [])
      } else {
        setItems([])
      }
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      onMouseEnter={handleHover}
      className="absolute -right-2 -top-2 z-50 hidden w-[220px] rounded-2xl p-2 group-hover/card:block"
      style={{
        background: "rgba(18,18,18,0.97)",
        border: "1px solid rgba(255,255,255,0.10)",
        boxShadow: "0 16px 48px rgba(0,0,0,0.65)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        // Position: float to the RIGHT of card if space, else left
        left: "calc(100% + 8px)",
        top: 0,
        bottom: "auto",
      }}
    >
      <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
        Similar to this
      </p>

      {loading && (
        <div aria-busy="true" className="space-y-1.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-2.5 rounded-xl p-1.5">
              <Skeleton className="h-14 w-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-3 w-2/3 rounded" />
                <Skeleton className="h-2.5 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && items && items.length === 0 && (
        <p className="px-1 py-3 text-xs text-white/30">No suggestions found</p>
      )}

      {!loading && items && items.length > 0 && (
        <div className="space-y-1.5">
          {items.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              href={`/${item.type}/${item.id}`}
              onClick={(e) => e.stopPropagation()}
              className="group/rec flex items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-white/8"
            >
              <img
                src={item.posterUrl}
                alt={item.title}
                className="h-14 w-10 shrink-0 rounded-lg object-cover"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-white group-hover/rec:text-primary">
                  {item.title}
                </p>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-white/40">
                  <Star className="h-2.5 w-2.5 fill-orange-400 text-orange-400" />
                  <span>{item.rating.toFixed(1)}</span>
                </div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/20 group-hover/rec:text-primary" />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
