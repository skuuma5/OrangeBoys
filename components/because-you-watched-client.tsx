"use client"

import * as React from "react"
import { ContentSection } from "@/components/content-section"
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select"
import type { Content } from "@/types"

export type WatchedTitleOption = {
  historyId: string
  tmdbId: string
  title: string
  type: "movie" | "series" | "anime"
}

export function BecauseYouWatchedClient({
  watchedTitles,
  initialItems,
  initialError,
}: {
  watchedTitles: WatchedTitleOption[]
  initialItems: Content[]
  initialError: string | null
}) {
  const [selectedHistoryId, setSelectedHistoryId] = React.useState(
    watchedTitles[0]?.historyId ?? ""
  )
  const [items, setItems] = React.useState(initialItems)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(initialError)

  const selectedTitle = watchedTitles.find(
    (title) => title.historyId === selectedHistoryId
  )
  const options = React.useMemo<CustomSelectOption[]>(
    () =>
      watchedTitles.map((title) => ({
        value: title.historyId,
        label: title.title,
      })),
    [watchedTitles]
  )

  React.useEffect(() => {
    if (!watchedTitles.some((title) => title.historyId === selectedHistoryId)) {
      setSelectedHistoryId(watchedTitles[0]?.historyId ?? "")
    }
  }, [selectedHistoryId, watchedTitles])

  React.useEffect(() => {
    if (!selectedTitle || selectedHistoryId === watchedTitles[0]?.historyId) {
      setItems(initialItems)
      setLoading(false)
      setError(initialError)
      return
    }

    const controller = new AbortController()
    const mediaType = selectedTitle.type === "movie" ? "movie" : "tv"
    const params = new URLSearchParams({
      id: selectedTitle.tmdbId,
      type: mediaType,
      full: "1",
    })

    setItems([])
    setLoading(true)
    setError(null)

    fetch(`/api/recommendations?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || "Could not load recommendations.")
        }
        if (!Array.isArray(data.items)) {
          throw new Error("The recommendations response was invalid.")
        }
        return data.items as Content[]
      })
      .then(setItems)
      .catch((fetchError: unknown) => {
        if (controller.signal.aborted) return
        console.error("Because-you-watched recommendations failed:", fetchError)
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Could not load recommendations."
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [initialError, initialItems, selectedHistoryId, selectedTitle, watchedTitles])

  if (!selectedTitle) return null

  return (
    <div className="space-y-1">
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-2 px-5 pt-5 sm:px-8 md:px-12 lg:px-16">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
          <span className="h-6 w-1.5 shrink-0 rounded-full bg-primary" />
          <span>Because you watched</span>
        </h2>
        <CustomSelect
          ariaLabel="Choose a title you watched"
          className="min-w-0 w-[min(280px,calc(100vw-2rem))] max-w-full"
          menuClassName="left-1/2 w-[min(280px,calc(100vw-2rem))] max-w-none -translate-x-1/2"
          onChange={setSelectedHistoryId}
          options={options}
          value={selectedHistoryId}
          variant="compact"
        />
      </div>

      {loading ? (
        <p aria-live="polite" className="px-5 py-10 text-sm text-white/60 sm:px-8 md:px-12 lg:px-16">
          Finding recommendations for {selectedTitle.title}…
        </p>
      ) : error ? (
        <p role="alert" className="px-5 py-10 text-sm text-red-400 sm:px-8 md:px-12 lg:px-16">
          {error}
        </p>
      ) : items.length > 0 ? (
        <ContentSection title="" items={items.slice(0, 12)} />
      ) : (
        <p className="px-5 py-10 text-sm text-white/60 sm:px-8 md:px-12 lg:px-16">
          No recommendations found for {selectedTitle.title}.
        </p>
      )}
    </div>
  )
}
