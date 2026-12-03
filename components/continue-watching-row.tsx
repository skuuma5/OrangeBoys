"use client"

import * as React from "react"
import { Check, Info, Pencil, Play, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { DragScrollRow } from "@/components/drag-scroll-row"
import type { ContentType } from "@/types"

export type ContinueWatchingItem = {
  id: string
  tmdbId: string
  type: ContentType
  title: string
  progress: number
  image: string
  description: string
  releaseDate: string
  rating: number
  posterUrl: string
  backdropUrl: string
  href: string
  detailHref: string
  season: number | null
  episode: number | null
}

export function ContinueWatchingRow({
  initialItems,
}: {
  initialItems: ContinueWatchingItem[]
}) {
  const router = useRouter()
  const [items, setItems] = React.useState(initialItems)
  const [isEditing, setIsEditing] = React.useState(false)
  const [removingId, setRemovingId] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const removeItem = async (item: ContinueWatchingItem) => {
    setRemovingId(item.id)
    setError(null)

    try {
      const response = await fetch(
        `/api/history?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      )
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || "Could not remove this title.")
      }

      setItems((current) => current.filter((entry) => entry.id !== item.id))
      router.refresh()
    } catch (removeError) {
      console.error("Watch history removal failed:", removeError)
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove this title."
      )
    } finally {
      setRemovingId(null)
    }
  }

  if (items.length === 0) return null

  return (
    <div className="w-full px-5 py-6 sm:px-8 md:px-12 lg:px-16 lg:py-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <span className="h-6 w-1.5 rounded-full bg-primary" />
          Continue Watching
          <Link
            href="/history"
            className="ml-1 text-xs font-medium text-white/40 transition hover:text-primary"
          >
            &rsaquo; See all
          </Link>
        </h2>
        <button
          type="button"
          aria-label={isEditing ? "Done editing watch history" : "Edit watch history"}
          aria-pressed={isEditing}
          onClick={() => {
            setIsEditing((editing) => !editing)
            setError(null)
          }}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
            isEditing
              ? "bg-primary text-white"
              : "text-white/50 hover:bg-white/10 hover:text-white"
          }`}
        >
          {isEditing ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {error}
        </p>
      )}

      <DragScrollRow className="flex w-full snap-x snap-mandatory gap-4 pb-4 hide-scrollbar sm:gap-5">
        {items.map((item) => (
          <article
            key={item.id}
            className="group relative w-full shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
          >
            <div className="relative aspect-video overflow-hidden rounded-xl bg-zinc-900 shadow-xl">
              <img
                src={item.image}
                alt={item.title}
                className={`h-full w-full object-cover transition-transform duration-500 ${
                  isEditing ? "" : "group-hover:scale-105"
                }`}
              />
              <div
                className={`absolute inset-0 transition-colors ${
                  isEditing ? "bg-black/10" : "bg-black/0 group-hover:bg-black/50"
                }`}
              />

              {isEditing && (
                <button
                  type="button"
                  aria-label={`Remove ${item.title} from Continue Watching`}
                  disabled={removingId === item.id}
                  onClick={() => void removeItem(item)}
                  className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white text-zinc-900 shadow-lg transition hover:scale-105 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {!isEditing && (
                <div className="absolute inset-x-0 bottom-0 flex translate-y-2 flex-col justify-end bg-gradient-to-t from-black/90 via-black/35 to-transparent px-3 pb-3 pt-12 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                  <div className="flex items-center gap-2">
                    <Link
                      href={item.href}
                      aria-label={`Resume ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition hover:scale-105"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </Link>
                    <Link
                      href={item.detailHref}
                      aria-label={`More information about ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-black/35 text-white backdrop-blur transition hover:bg-white/15"
                    >
                      <Info className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                <div
                  className="h-full bg-primary shadow-[0_0_10px_rgba(255,106,0,0.8)] transition-[width] duration-300"
                  style={{ width: `${item.progress}%` }}
                />
              </div>
            </div>

            <div className="mt-2 min-w-0">
              <h3 className="truncate text-sm font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-0.5 text-xs text-white/55">
                {item.season
                  ? `S${item.season} E${item.episode || 1} · ${item.progress}% watched`
                  : `${item.progress}% watched`}
              </p>
            </div>
          </article>
        ))}
      </DragScrollRow>
    </div>
  )
}
