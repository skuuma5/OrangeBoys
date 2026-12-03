"use client"

import * as React from "react"
import { LayoutGroup, motion } from "framer-motion"
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Settings,
  SkipForward,
  ChevronLeft,
  ChevronDown,
  ChevronUp
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Slider } from "@/components/ui/slider"
import { OrangePlayer } from "@/components/player/orange-player"
import type { LiveMediaQuery, PlayerMediaMetadata } from "@/components/player/player-types"

const ENABLE_ORANGEBOYS_PLAYER = true

interface VideoPlayerProps {
  title: string
  onClose?: () => void
  embedUrl?: string
  fallbackEmbedUrls?: string[]
  sources?: Array<{ name: string; url: string }>
  history?: {
    tmdbId: string
    type: "movie" | "series" | "anime"
    title: string
    description?: string
    releaseDate?: string
    rating?: number
    duration?: string
    backdropUrl?: string
    posterUrl?: string
    season?: number
    episode?: number
  }
}

export function VideoPlayer({ title, onClose, embedUrl, fallbackEmbedUrls = [], sources: providedSources, history }: VideoPlayerProps) {
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [volume, setVolume] = React.useState(80)
  const [isMuted, setIsMuted] = React.useState(false)
  const [showControls, setShowControls] = React.useState(true)
  const controlsTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const fallbackSources = React.useMemo(
    () => fallbackEmbedUrls.map((url, index) => ({ name: `Server ${index + 2}`, url })),
    [fallbackEmbedUrls],
  )
  const sources = React.useMemo(() => {
    if (providedSources?.length) return providedSources
    if (embedUrl) return [{ name: "Server 1", url: embedUrl }, ...fallbackSources]
    return []
  }, [providedSources, embedUrl, fallbackSources])
  const [sourceIndex, setSourceIndex] = React.useState(0)
  const [loadedSource, setLoadedSource] = React.useState<string | null>(null)
  const [showAllServers, setShowAllServers] = React.useState(false)
  const lastProgressSaveRef = React.useRef({ key: "", currentTime: 0 })
  const canUseOrangePlayer = ENABLE_ORANGEBOYS_PLAYER && Boolean(history?.tmdbId)
  const [useCustomPlayer, setUseCustomPlayer] = React.useState(canUseOrangePlayer)
  const [enrichedMeta, setEnrichedMeta] = React.useState<Partial<PlayerMediaMetadata> | null>(null)
  const liveQuery = React.useMemo<LiveMediaQuery | undefined>(() => {
    if (!canUseOrangePlayer || !history?.tmdbId) return undefined
    const isTv = history.type === "series" || history.type === "anime"
    return {
      type: isTv ? "tv" : "movie",
      tmdbId: history.tmdbId,
      season: isTv ? history.season ?? 1 : undefined,
      episode: isTv ? history.episode ?? 1 : undefined,
    }
  }, [canUseOrangePlayer, history?.tmdbId, history?.type, history?.season, history?.episode])

  React.useEffect(() => {
    setSourceIndex(0)
    setLoadedSource(null)
    setEnrichedMeta(null)
    setUseCustomPlayer(canUseOrangePlayer)
  }, [canUseOrangePlayer, embedUrl, providedSources?.map((source) => source.url).join("|")])

  React.useEffect(() => {
    if (!useCustomPlayer || !liveQuery) return
    const controller = new AbortController()
    const params = new URLSearchParams({
      type: liveQuery.type,
      tmdbId: liveQuery.tmdbId,
    })
    if (liveQuery.type === "tv") {
      params.set("season", String(liveQuery.season ?? 1))
      params.set("episode", String(liveQuery.episode ?? 1))
    }
    fetch(`/api/player/metadata?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return
        setEnrichedMeta({
          title: data.title,
          overview: data.overview || undefined,
          releaseYear: data.releaseYear || undefined,
          rating: typeof data.rating === "number" ? data.rating : undefined,
          logoUrl: data.logoUrl || undefined,
          backdropUrl: data.backdropUrl || undefined,
          episodeTitle: data.episodeTitle || undefined,
          durationSeconds: data.durationSeconds || undefined,
        })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [useCustomPlayer, liveQuery])

  React.useEffect(() => {
    if (!embedUrl || !history) return
    fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...history, progress: 1, initializeOnly: true }),
    }).then((response) => {
      if (!response.ok) {
        console.error("Could not initialize watch history:", response.status)
      }
    }).catch((error: unknown) => {
      console.error("Could not initialize watch history:", error)
    })
  }, [embedUrl, history])

  const handleProgressUpdate = React.useCallback(
    (
      currentTimeSeconds: number,
      durationSeconds: number,
      season?: number,
      episode?: number,
      force = false
    ) => {
      if (!history || durationSeconds <= 0 || currentTimeSeconds <= 0) return

      const key = `${history.tmdbId}:${season ?? "movie"}:${episode ?? ""}`
      const previous = lastProgressSaveRef.current
      const movedBackward =
        previous.key === key && currentTimeSeconds < previous.currentTime
      if (
        previous.key === key &&
        ((currentTimeSeconds <= previous.currentTime && !movedBackward) ||
          (!force &&
            !movedBackward &&
            currentTimeSeconds - previous.currentTime < 10))
      ) {
        return
      }

      lastProgressSaveRef.current = { key, currentTime: currentTimeSeconds }
      const progress = Math.max(
        1,
        Math.min(100, Math.floor((currentTimeSeconds / durationSeconds) * 100))
      )
      fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...history,
          progress,
          season: season ?? history.season,
          episode: episode ?? history.episode,
        }),
      }).then((response) => {
        if (!response.ok) {
          console.error("Could not save watch progress:", response.status)
        }
      }).catch((error: unknown) => {
        console.error("Could not save watch progress:", error)
      })
    },
    [history]
  )

  const handleMouseMove = () => {
    setShowControls(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000)
  }

  if (embedUrl) {
    const customMetadata: PlayerMediaMetadata = {
      mediaType: history?.type === "series" || history?.type === "anime" ? "series" : "movie",
      title: enrichedMeta?.title || history?.title || title,
      overview: enrichedMeta?.overview ?? history?.description,
      releaseYear: enrichedMeta?.releaseYear ?? history?.releaseDate?.slice(0, 4),
      rating: enrichedMeta?.rating ?? history?.rating,
      logoUrl: enrichedMeta?.logoUrl,
      backdropUrl: enrichedMeta?.backdropUrl ?? history?.backdropUrl,
      seasonNumber: history?.season,
      episodeNumber: history?.episode,
      episodeTitle: enrichedMeta?.episodeTitle,
      durationSeconds: enrichedMeta?.durationSeconds ?? 5400,
    }

    return (
      <div className="space-y-3">
        {useCustomPlayer && liveQuery ? (
          <OrangePlayer
            metadata={customMetadata}
            liveQuery={liveQuery}
            onProgressUpdate={handleProgressUpdate}
            onSwitchToExternalServer={
              sources.length > 0
                ? () => {
                    setUseCustomPlayer(false)
                    setLoadedSource(null)
                    setSourceIndex(0)
                  }
                : undefined
            }
            externalServerLabel={sources[0]?.name}
          />
        ) : (
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
            <iframe
              key={sources[sourceIndex].url}
              className="absolute inset-0 h-full w-full"
              src={sources[sourceIndex].url}
              title={title}
              referrerPolicy="origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              onLoad={() => setLoadedSource(sources[sourceIndex].url)}
            />
            {loadedSource !== sources[sourceIndex].url && (
              <div className="absolute inset-0 flex items-center justify-center bg-black">
                <div className="flex items-center gap-3 text-sm font-bold text-white/70">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-primary" />
                  Loading {sources[sourceIndex].name}...
                </div>
              </div>
            )}
          </div>
        )}
        {(sources.length > 1 || canUseOrangePlayer) && (() => {
          const allOptions = [
            ...(canUseOrangePlayer
              ? [{ id: "orangeboys", name: "OrangeBoys", isCustom: true, index: -1 }]
              : []),
            ...sources.map((source, index) => ({
              id: source.url,
              name: source.name,
              isCustom: false,
              index,
            })),
          ]

          return (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  Servers
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllServers((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-white/55 transition-colors hover:text-white sm:hidden"
                >
                  <span>{showAllServers ? "Compact" : `View all (${allOptions.length})`}</span>
                  {showAllServers ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <LayoutGroup id="player-source-dock">
                <div
                  className={cn(
                    "border border-white/10 bg-white/[0.03] p-1.5 backdrop-blur-xl",
                    showAllServers
                      ? "grid grid-cols-2 gap-1 rounded-2xl sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                      : "hide-scrollbar flex items-center gap-1 overflow-x-auto rounded-full sm:grid sm:grid-cols-3 sm:overflow-visible sm:rounded-2xl md:grid-cols-4 lg:grid-cols-6"
                  )}
                >
                  {allOptions.map((option) => {
                    const isActive = option.isCustom
                      ? useCustomPlayer
                      : !useCustomPlayer && sourceIndex === option.index

                    return (
                      <motion.button
                        key={option.id}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          if (option.isCustom) {
                            setUseCustomPlayer(true)
                          } else {
                            setUseCustomPlayer(false)
                            setLoadedSource(null)
                            setSourceIndex(option.index)
                          }
                        }}
                        className={cn(
                          "relative flex h-9 shrink-0 items-center justify-center px-3.5 text-xs font-semibold transition-colors sm:w-full",
                          showAllServers ? "rounded-xl" : "rounded-full sm:rounded-xl",
                          isActive
                            ? "text-white"
                            : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="player-source-active-pill"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 34,
                            }}
                            className={cn(
                              "absolute inset-0 bg-primary",
                              showAllServers
                                ? "rounded-xl"
                                : "rounded-full sm:rounded-xl"
                            )}
                          />
                        )}
                        <span className="relative z-10 truncate">
                          {option.name}
                        </span>
                      </motion.button>
                    )
                  })}
                </div>
              </LayoutGroup>
            </div>
          )
        })()}
      </div>
    )
  }

  return (
    <div
      className="group relative aspect-video w-full overflow-hidden bg-black rounded-2xl shadow-2xl border border-white/5"
      onMouseMove={handleMouseMove}
    >
      {/* Video Placeholder */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-20 w-20 rounded-full bg-primary/20 flex items-center justify-center mx-auto border border-primary/50 animate-pulse">
            <Play className="h-10 w-10 text-primary fill-current" />
          </div>
          <p className="text-gray-400 text-sm font-medium">Click to Play Demo Content</p>
        </div>
      </div>

      {/* Overlay Controls */}
      <div
        className={cn(
          "absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/60 p-6 transition-opacity duration-500",
          showControls ? "opacity-100" : "opacity-0"
        )}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {onClose && (
              <button onClick={onClose} className="text-white hover:text-primary transition-colors">
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            <h2 className="text-lg font-bold text-white tracking-tight">{title}</h2>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-white/70 hover:text-white"><Settings className="h-5 w-5" /></button>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="space-y-4">
          {/* Progress Slider */}
          <div className="px-2">
            <div className="relative h-1 w-full bg-white/20 rounded-full overflow-hidden group/progress cursor-pointer">
              <div
                className="absolute top-0 left-0 h-full bg-primary shadow-[0_0_10px_rgba(237,119,60,0.8)]"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="text-white hover:text-primary transition-colors transform hover:scale-110"
              >
                {isPlaying ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current" />}
              </button>

              <div className="flex items-center gap-4">
                <button className="text-white/70 hover:text-white"><RotateCcw className="h-5 w-5" /></button>
                <button className="text-white/70 hover:text-white"><RotateCw className="h-5 w-5" /></button>
                <button className="text-white/70 hover:text-white"><SkipForward className="h-5 w-5 fill-current" /></button>
              </div>

              <div className="flex items-center gap-3 ml-4">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="text-white/70 hover:text-white"
                >
                  {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <div className="w-24 h-1 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-white w-3/4" />
                </div>
              </div>

              <span className="text-sm font-medium text-white/70">
                12:45 / 02:15:00
              </span>
            </div>

            <div className="flex items-center gap-6">
              <button className="text-sm font-bold text-white/70 hover:text-white bg-white/10 px-2 py-0.5 rounded border border-white/10">
                1080p
              </button>
              <button className="text-white/70 hover:text-white"><Maximize className="h-5 w-5" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
