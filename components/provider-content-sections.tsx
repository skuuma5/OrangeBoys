"use client"

import * as React from "react"
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { ContentCard } from "@/components/content-card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import type { WatchProviderItem } from "@/lib/tmdb"
import type { Content } from "@/types"

type ProviderContentSectionsProps = {
  providers: WatchProviderItem[]
  initialProviderId: string
  initialMovies: Content[]
  initialSeries: Content[]
}

export function ProviderContentSections({
  providers,
  initialProviderId,
  initialMovies,
  initialSeries,
}: ProviderContentSectionsProps) {
  const availableProviders = providers.filter((provider) => provider.id !== "192")

  if (availableProviders.length === 0) return null

  return (
    <div className="space-y-2">
      <ProviderContentRow
        initialItems={initialMovies}
        initialProviderId={initialProviderId}
        mediaType="movie"
        providers={availableProviders}
        title="Movies on"
      />
      <ProviderContentRow
        initialItems={initialSeries}
        initialProviderId={initialProviderId}
        mediaType="tv"
        providers={availableProviders}
        title="TV on"
      />
    </div>
  )
}

function ProviderContentRow({
  initialItems,
  initialProviderId,
  mediaType,
  providers,
  title,
}: {
  initialItems: Content[]
  initialProviderId: string
  mediaType: "movie" | "tv"
  providers: WatchProviderItem[]
  title: string
}) {
  const [providerId, setProviderId] = React.useState(initialProviderId)
  const [items, setItems] = React.useState(initialItems)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [retryCount, setRetryCount] = React.useState(0)
  const [providerMenuOpen, setProviderMenuOpen] = React.useState(false)
  const selectedProvider = providers.find((provider) => provider.id === providerId) ?? providers[0]
  const { ref: scrollerRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>()

  React.useEffect(() => {
    if (providerId === initialProviderId) {
      setItems(initialItems)
      setLoading(false)
      setError(null)
      return
    }

    const controller = new AbortController()
    const params = new URLSearchParams({ providerId, mediaType })

    setItems([])
    setLoading(true)
    setError(null)

    fetch(`/api/provider-content?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || "Failed to fetch provider titles")
        }
        if (!Array.isArray(data.items)) {
          throw new Error("The provider response was invalid")
        }
        return data.items as Content[]
      })
      .then(setItems)
      .catch((fetchError: unknown) => {
        if (controller.signal.aborted) return
        console.error("Provider content error:", fetchError)
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Could not load titles for this provider."
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [initialItems, initialProviderId, mediaType, providerId, retryCount])

  const scroll = (direction: "left" | "right") => {
    const scroller = scrollerRef.current
    if (!scroller) return

    scroller.scrollBy({
      left:
        direction === "right"
          ? scroller.clientWidth * 0.82
          : -scroller.clientWidth * 0.82,
      behavior: "smooth",
    })
  }

  const menuName = mediaType === "movie" ? "movies" : "TV shows"

  return (
    <section className="group/provider-row relative w-full py-4 md:py-5">
      <div className="mb-3 flex items-center gap-2 px-5 sm:px-8 md:px-12 lg:px-16">
        <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
        <DropdownMenu onOpenChange={setProviderMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              aria-label={`Choose provider for ${menuName}`}
              className="inline-flex max-w-[190px] items-center gap-1 border-b border-white/45 pb-0.5 text-xl font-bold tracking-tight text-white transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-2xl"
              type="button"
            >
              <span className="truncate">{selectedProvider.name}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  providerMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="hide-scrollbar min-w-[220px] overflow-y-auto overscroll-contain"
            style={{
              maxHeight:
                "min(13rem, var(--radix-dropdown-menu-content-available-height, 13rem))",
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
          >
            {providers.map((provider) => (
              <DropdownMenuItem
                key={provider.id}
                onSelect={() => setProviderId(provider.id)}
                className="gap-3 px-3 py-2.5"
              >
                <img
                  src={provider.logoUrl}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span className="flex-1 truncate">{provider.name}</span>
                {provider.id === providerId && (
                  <Check aria-hidden="true" className="h-4 w-4 text-primary" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {loading ? (
        <div
          aria-live="polite"
          className="mx-5 flex min-h-48 items-center text-sm text-white/65 sm:mx-8 md:mx-12 lg:mx-16"
        >
          Loading {menuName} on {selectedProvider.name}…
        </div>
      ) : error ? (
        <div className="mx-5 flex min-h-48 items-center gap-3 text-sm text-white/70 sm:mx-8 md:mx-12 lg:mx-16">
          <p>Couldn’t load {menuName} on {selectedProvider.name}: {error}</p>
          <button
            className="shrink-0 font-semibold text-primary hover:text-primary/80"
            onClick={() => setRetryCount((count) => count + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="px-5 py-10 text-sm text-white/60 sm:px-8 md:px-12 lg:px-16">
          No {menuName} are available on {selectedProvider.name} right now.
        </p>
      ) : (
        <div className="relative">
          <button
            aria-label={`Scroll ${title} ${selectedProvider.name} left`}
            className="absolute left-0 top-0 z-20 hidden h-full w-12 items-center justify-center bg-transparent text-white opacity-0 transition-opacity hover:opacity-100 group-hover/provider-row:flex md:w-16"
            onClick={() => scroll("left")}
            type="button"
          >
            <ChevronLeft className="h-8 w-8 drop-shadow-lg" />
          </button>
          <div
            {...dragProps}
            className={`hide-scrollbar flex w-full gap-3 overflow-x-auto overflow-y-hidden px-5 py-4 select-none sm:gap-4 sm:px-8 md:px-12 lg:px-16 ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            ref={scrollerRef}
          >
            {items.map((item) => (
              <div
                className="relative z-10 w-[280px] shrink-0 transition-all hover:z-30 sm:w-[320px] md:w-[330px] lg:w-[350px] xl:w-[360px]"
                key={item.id}
              >
                <ContentCard content={item} variant="provider" />
              </div>
            ))}
          </div>
          <button
            aria-label={`Scroll ${title} ${selectedProvider.name} right`}
            className="absolute right-0 top-0 z-20 flex h-full w-12 items-center justify-center bg-transparent text-white opacity-0 transition-opacity hover:opacity-100 group-hover/provider-row:opacity-100 md:w-16"
            onClick={() => scroll("right")}
            type="button"
          >
            <ChevronRight className="h-8 w-8 drop-shadow-lg" />
          </button>
        </div>
      )}
    </section>
  )
}
