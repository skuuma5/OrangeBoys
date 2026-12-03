"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Star, Volume2, VolumeX } from "lucide-react"
import { ExpandableDescription } from "@/components/expandable-description"

type Trailer = {
  id: string
  title: string
  description: string
  type: "movie" | "series"
  releaseDate: string
  rating: number
  backdropUrl: string
  posterUrl: string
  videoKey: string
  videoName: string
}

function Reel({ trailer, compact = false }: { trailer: Trailer; compact?: boolean }) {
  const reelRef = useRef<HTMLElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const contentUrl = `/${trailer.type}/${trailer.id}`

  useEffect(() => {
    const reel = reelRef.current
    if (!reel) return

    const observer = new IntersectionObserver(([entry]) => {
      setPlaying(entry.isIntersecting && entry.intersectionRatio >= 0.55)
    }, { threshold: [0, 0.55, 1] })

    observer.observe(reel)
    return () => observer.disconnect()
  }, [])

  return (
    <article ref={reelRef} className={`relative h-full w-full shrink-0 snap-start overflow-hidden bg-zinc-950 ${compact ? "min-h-[70vh] rounded-3xl sm:border sm:border-white/10" : "min-h-full rounded-none sm:max-w-[460px] sm:rounded-3xl sm:border sm:border-white/10"}`}>
      <img src={trailer.backdropUrl || trailer.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/90" />

      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4 text-white md:top-16">
        <Link href="/" aria-label="Back to home" className="flex h-10 w-10 items-center justify-center text-white transition hover:scale-110">
          <ArrowLeft className="h-6 w-6" />
        </Link>
        <span className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black/35 px-3 py-1.5 text-xs font-bold backdrop-blur-sm">TRAILERS</span>
        <button type="button" onClick={() => setMuted((value) => !value)} aria-label={muted ? "Unmute trailer" : "Mute trailer"} className="flex h-10 w-10 items-center justify-center text-white">
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      <div className="absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 overflow-hidden bg-black shadow-2xl">
        {playing ? (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube.com/embed/${trailer.videoKey}?autoplay=1&mute=${muted ? 1 : 0}&rel=0&playsinline=1`}
            title={`${trailer.title} ${trailer.videoName}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <img src={`https://img.youtube.com/vi/${trailer.videoKey}/hqdefault.jpg`} alt="" className="aspect-video w-full object-cover" />
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 max-h-[52%] space-y-3 overflow-y-auto p-5 text-white sm:p-6">
        <Link href={contentUrl} className="text-xl font-black leading-tight hover:text-primary sm:text-2xl">{trailer.title}</Link>
        <div className="flex flex-wrap items-center gap-3 text-sm text-white/80">
          <span className="capitalize">{trailer.type}</span>
          {trailer.releaseDate && <span>{trailer.releaseDate}</span>}
          {trailer.rating > 0 && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />{trailer.rating}</span>}
        </div>
        {trailer.description && (
          <ExpandableDescription
            text={trailer.description}
            className="max-w-sm text-sm leading-5 text-white/75"
          />
        )}
        <p className="text-xs font-semibold text-white/55">{trailer.videoName}</p>
        <a href={`https://www.youtube.com/watch?v=${trailer.videoKey}`} target="_blank" rel="noreferrer" className="inline-flex text-xs font-bold text-white/70 underline underline-offset-4 transition hover:text-white">Open trailer on YouTube</a>
      </div>
    </article>
  )
}

export function YouTubeShorts({ trailers }: { trailers: Trailer[] }) {
  const [items, setItems] = useState(trailers)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef(1)

  useEffect(() => {
    const sentinel = sentinelRef.current
    const scroller = scrollerRef.current
    if (!sentinel || !scroller || !hasMore || isLoadingMore) return

    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || isLoadingMore || !hasMore) return
      setIsLoadingMore(true)
      try {
        const nextPage = pageRef.current + 1
        const response = await fetch(`/api/youtube-trailers?page=${nextPage}`)
        if (!response.ok) throw new Error("Could not load more trailers")
        const data = await response.json()
        const nextItems = (data.trailers || []) as Trailer[]
        if (nextItems.length === 0) {
          setHasMore(false)
        } else {
          pageRef.current = nextPage
          setItems((current) => {
            const known = new Set(current.map((item) => `${item.type}:${item.id}:${item.videoKey}`))
            return [...current, ...nextItems.filter((item) => !known.has(`${item.type}:${item.id}:${item.videoKey}`))]
          })
        }
      } catch {
        setHasMore(false)
      } finally {
        setIsLoadingMore(false)
      }
    }, { root: scroller, rootMargin: "0px 0px 500px 0px" })

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, isLoadingMore])

  return (
    <main className="h-[100svh] overflow-hidden bg-black text-white">
      {items.length ? (
        <div ref={scrollerRef} className="hide-scrollbar mx-auto flex h-full w-full max-w-5xl snap-y snap-mandatory flex-col items-center overflow-y-auto overscroll-contain">
          {items.map((trailer) => <Reel key={`${trailer.type}-${trailer.id}:${trailer.videoKey}`} trailer={trailer} />)}
          {hasMore && <div ref={sentinelRef} className="h-1 w-full shrink-0" aria-label="Loading more trailers" />}
          {isLoadingMore && <p className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 text-xs font-semibold text-white/70">Loading more trailers…</p>}
        </div>
      ) : (
        <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center text-center">
          <p className="text-lg font-bold">No trailers are available right now.</p>
          <p className="mt-2 text-sm text-white/60">Try again later when TMDB has YouTube trailers for trending titles.</p>
        </div>
      )}
    </main>
  )
}
