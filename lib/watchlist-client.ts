"use client"

import {
  DEFAULT_WATCHLIST_STATUS,
  type WatchlistStatus,
} from "@/lib/watchlist-status"

export interface QuickAddPayload {
  id: string
  type: "movie" | "series" | "anime" | string
  title: string
  description?: string
  releaseDate?: string
  rating?: number
  duration?: string
  backdropUrl?: string
  posterUrl?: string
}

export const WATCHLIST_UPDATED_EVENT = "orangeboys:watchlist-updated"

export function notifyWatchlistUpdated(
  tmdbId: string,
  type: string,
  status: WatchlistStatus | null
) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(WATCHLIST_UPDATED_EVENT, {
      detail: { tmdbId, type, status },
    })
  )
}

export async function saveToWatchlist(
  item: QuickAddPayload,
  status: WatchlistStatus = DEFAULT_WATCHLIST_STATUS
): Promise<
  | { ok: true; status: WatchlistStatus }
  | { ok: false; unauthorized?: boolean }
> {
  try {
    const response = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tmdbId: item.id,
        type: item.type,
        title: item.title,
        description: item.description || "",
        releaseDate: item.releaseDate || "",
        rating: Number(item.rating || 0),
        duration: item.duration,
        backdropUrl: item.backdropUrl || "",
        posterUrl: item.posterUrl || "",
        status,
      }),
    })

    if (response.status === 401) {
      return { ok: false, unauthorized: true }
    }

    if (!response.ok) {
      return { ok: false }
    }

    notifyWatchlistUpdated(item.id, item.type, status)
    return { ok: true, status }
  } catch {
    return { ok: false }
  }
}

export async function removeFromWatchlist(
  tmdbId: string,
  type: string
): Promise<{ ok: boolean; unauthorized?: boolean }> {
  try {
    const response = await fetch(
      `/api/watchlist?tmdbId=${encodeURIComponent(tmdbId)}&type=${encodeURIComponent(type)}`,
      { method: "DELETE" }
    )
    if (response.status === 401) {
      return { ok: false, unauthorized: true }
    }
    if (!response.ok) return { ok: false }
    notifyWatchlistUpdated(tmdbId, type, null)
    return { ok: true }
  } catch {
    return { ok: false }
  }
}
