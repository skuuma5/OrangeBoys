"use client"

import * as React from "react"
import { Content } from "@/types"
import { Play, Star, Info, ChevronDown } from "lucide-react"
import Link from "next/link"
import { useReducedMotion } from "framer-motion"
import { useRouter } from "next/navigation"
import { QuickAddButton } from "@/components/quick-add-button"
import { WatchStatusDropdown } from "@/components/watch-status-dropdown"
import {
  WATCHLIST_UPDATED_EVENT,
  saveToWatchlist,
} from "@/lib/watchlist-client"
import {
  getWatchlistCategoryMeta,
  type WatchlistStatus,
} from "@/lib/watchlist-status"
import ticketStyles from "./ticket-card.module.css"

interface ContentCardProps {
  content: Content
  variant?: "default" | "provider"
  hideAddAction?: boolean
  onStatusChange?: (content: Content, status: WatchlistStatus) => void
  onRemoveItem?: (content: Content) => void
}

export function ContentCard({
  content,
  variant = "default",
  hideAddAction = false,
  onStatusChange,
  onRemoveItem,
}: ContentCardProps) {
  const router = useRouter()
  const prefersReducedMotion = useReducedMotion()
  const isProviderCard = variant === "provider"
  const imageUrl = isProviderCard
    ? content.hasBackdrop
      ? content.backdropUrl
      : content.hasPoster
        ? content.posterUrl
        : null
    : content.posterUrl
  const detailsUrl = `/${content.type}/${content.id}`
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [ticketOpen, setTicketOpen] = React.useState(false)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const [saved, setSaved] = React.useState(Boolean(content.watchStatus))
  const [saving, setSaving] = React.useState(false)
  const [tearing, setTearing] = React.useState(false)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const pointerTypeRef = React.useRef<string>("mouse")
  const menuContainerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    setSaved(Boolean(content.watchStatus))
  }, [content.id, content.type, content.watchStatus])

  React.useEffect(() => {
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { tmdbId?: string; type?: string; status?: string | null }
        | undefined
      if (detail?.tmdbId === content.id && detail?.type === content.type) {
        setSaved(Boolean(detail.status))
      }
    }
    window.addEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, onUpdated)
  }, [content.id, content.type])

  React.useEffect(() => {
    if (!ticketOpen || isProviderCard) return
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        setTicketOpen(false)
        setDetailsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
    }
  }, [ticketOpen, isProviderCard])

  React.useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Element | null
      if (target?.closest('[data-watch-status-menu="true"]')) return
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

  const ratingValue = Number(content.rating || 0)
  const ratingDash = Math.max(0, Math.min(100, Math.round(ratingValue * 10)))
  const typeLabel =
    content.type === "movie"
      ? "Film"
      : content.type === "anime"
        ? "Anime"
        : "Series"

  const handleSaveTicket = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (saving || saved) return

    setSaving(true)
    const result = await saveToWatchlist(
      {
        id: content.id,
        type: content.type,
        title: content.title,
        description: content.description,
        releaseDate: content.releaseDate,
        rating: content.rating,
        backdropUrl: content.backdropUrl,
        posterUrl: content.posterUrl,
      },
      "WANT_TO_WATCH"
    )
    setSaving(false)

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
    <div
      ref={cardRef}
      onPointerDown={(event) => {
        pointerTypeRef.current = event.pointerType
      }}
      onPointerLeave={(event) => {
        if (!isProviderCard && event.pointerType === "mouse" && !menuOpen) {
          setDetailsOpen(false)
        }
      }}
      onClick={() => {
        if (!isProviderCard && pointerTypeRef.current !== "mouse" && !ticketOpen) {
          setTicketOpen(true)
          return
        }
        router.push(detailsUrl)
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && (ticketOpen || detailsOpen)) {
          setTicketOpen(false)
          setDetailsOpen(false)
          return
        }
        if (event.key === "Enter" || event.key === " ") router.push(detailsUrl)
      }}
      role="link"
      tabIndex={0}
      className={`group relative w-full cursor-pointer rounded-xl bg-zinc-900 shadow-lg ${
        isProviderCard
          ? `aspect-video border border-white/10 transition-[transform,border-color,box-shadow] duration-300 ease-out hover:border-white/30 hover:shadow-2xl ${
              menuOpen || prefersReducedMotion ? "" : "hover:-translate-y-0.5"
            }`
          : `${ticketStyles.card} aspect-[2/3] ${
              ticketOpen || menuOpen ? ticketStyles.open : ""
            } ${detailsOpen ? ticketStyles.det : ""}`
      } ${
        menuOpen ? "z-40" : ""
      }`}
    >
      {/* Clipped poster + hover overlay layer */}
      <div className="relative h-full w-full overflow-hidden rounded-xl">
        {imageUrl && (
          <img
            src={imageUrl}
            alt={content.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        )}

        {/* Overlay on Hover */}
        {isProviderCard ? (
          <div className="absolute inset-0 z-10 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/35 to-transparent p-3 opacity-100 transition-opacity duration-200 sm:p-4">
            <div className="flex min-w-0 items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-white sm:text-base">
                  {content.titleLogo ? (
                    <img
                      src={content.titleLogo}
                      alt={content.title}
                      className="max-h-8 max-w-[180px] object-contain object-left"
                    />
                  ) : (
                    content.title
                  )}
                </h3>
                <div className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-[10px] font-medium text-gray-300 sm:text-xs">
                  <span className="flex shrink-0 items-center gap-0.5 text-orange-300">
                    <Star className="h-3 w-3 fill-current" />
                    {content.rating}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{content.releaseDate || content.type}</span>
                  {content.genres[0] && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{content.genres[0]}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href={`${detailsUrl}?play=1#player`}
                  onClick={(event) => event.stopPropagation()}
                  aria-label={`Play ${content.title}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white shadow-lg backdrop-blur-md transition duration-300 hover:border-white hover:bg-white hover:text-black ${
                    prefersReducedMotion ? "transition-none" : "hover:scale-105"
                  }`}
                >
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                </Link>
                {!hideAddAction && (
                  <QuickAddButton
                    item={content}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                  />
                )}
                <Link
                  href={detailsUrl}
                  onClick={(event) => event.stopPropagation()}
                  aria-label={`View ${content.title} details`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/25"
                >
                  <Info className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={ticketStyles.stub}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={ticketStyles.head}
              aria-expanded={ticketOpen}
              onClick={() => {
                if (pointerTypeRef.current !== "mouse") {
                  setTicketOpen((prev) => {
                    if (prev) setDetailsOpen(false)
                    return !prev
                  })
                } else {
                  router.push(detailsUrl)
                }
              }}
            >
              <span className={ticketStyles.headText}>
                <em className={ticketStyles.headEyebrow}>
                  {content.genres[0] || typeLabel}
                </em>
                <h3 className={ticketStyles.headTitle}>{content.title}</h3>
              </span>
              <span
                className={ticketStyles.seal}
                role="img"
                aria-label={`Rating ${ratingValue.toFixed(1)} out of 10`}
              >
                <svg viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="18.5" strokeWidth="0.6" />
                  <circle
                    cx="20"
                    cy="20"
                    r="18.5"
                    strokeWidth="2.6"
                    pathLength={100}
                    strokeDasharray={`${ratingDash} 100`}
                  />
                </svg>
                {ratingValue.toFixed(1)}
              </span>
            </button>

            <div className={ticketStyles.body}>
              <div className={ticketStyles.bodyLeft}>
                <div className={ticketStyles.meta}>
                  <span>{content.releaseDate || "—"}</span>
                  <i />
                  <span>{typeLabel}</span>
                  <i />
                  <span>{content.duration || `${ratingValue.toFixed(1)}★`}</span>
                </div>
                <div className={ticketStyles.acts}>
                  {!hideAddAction ? (
                    <button
                      type="button"
                      className={ticketStyles.saveBtn}
                      aria-pressed={saved}
                      disabled={saving}
                      onClick={handleSaveTicket}
                    >
                      <span className={`${ticketStyles.ico} ${ticketStyles.saveIco}`} />
                      <span>{saved ? "Saved" : "Save"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => router.push(detailsUrl)}
                    >
                      <span className={ticketStyles.ico} />
                      <span>Open</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className={ticketStyles.aboutBtn}
                    aria-expanded={detailsOpen}
                    onClick={() => {
                      setTicketOpen(true)
                      setDetailsOpen((prev) => !prev)
                    }}
                  >
                    <span className={`${ticketStyles.ico} ${ticketStyles.aboutIco}`} />
                    <span>{detailsOpen ? "Close" : "Details"}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                aria-label={`Play ${content.title}`}
                className={`${ticketStyles.play} ${tearing ? ticketStyles.tearing : ""}`}
                onClick={() => {
                  setTearing(true)
                  window.setTimeout(() => {
                    router.push(`${detailsUrl}?play=1#player`)
                  }, 180)
                }}
              >
                <svg viewBox="0 0 10 12" aria-hidden="true">
                  <path d="M0 0l10 6-10 6z" />
                </svg>
                <b>PLAY</b>
              </button>
            </div>

            <dl className={ticketStyles.more}>
              <div className={ticketStyles.moreRow}>
                <dt>Genre</dt>
                <i />
                <dd>{content.genres.slice(0, 2).join(", ") || typeLabel}</dd>
              </div>
              <div className={ticketStyles.moreRow}>
                <dt>Release</dt>
                <i />
                <dd>{content.fullReleaseDate || content.releaseDate || "—"}</dd>
              </div>
              <div className={ticketStyles.moreRow}>
                <dt>Page</dt>
                <i />
                <dd>
                  <Link href={detailsUrl} className="underline">
                    Open Info
                  </Link>
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* Badges */}
        <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col gap-1">
          {content.rating > 8.5 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B83D] px-2.5 py-0.5 text-[10px] font-bold text-[#14110F] shadow-md">
              <Star className="h-2.5 w-2.5 fill-current" />
              Top Rated
            </span>
          )}
        </div>

        {/* Series Folder Tab (top-right) */}
        {!isProviderCard && content.type === "series" && !onStatusChange && (
          <div
            aria-label={
              content.seasons ? `${content.seasons} seasons` : "Series"
            }
            className="pointer-events-none absolute right-0 top-0 z-10 flex items-stretch"
          >
            <svg
              viewBox="0 0 24 28"
              className="-mr-px h-7 w-6 shrink-0 text-[#222633]/95"
              aria-hidden="true"
            >
              <path
                d="M0 0 H24 V28 H22 C16 28 13 24 9 14 C6 5 3 0 0 0 Z"
                fill="currentColor"
              />
            </svg>
            <div className="flex h-7 items-center bg-[#222633]/95 pl-0.5 pr-3 text-[11px] font-bold tracking-wide text-white">
              <span>{content.seasons ? `S ${content.seasons}` : "S"}</span>
            </div>
          </div>
        )}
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
            anchorRef={menuContainerRef}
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
    </div>
  )
}
