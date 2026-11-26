"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Star, X } from "lucide-react"

type EpisodeRating = { episodeNumber: number; rating: number; voteCount: number }
type RatedSeason = { seasonNumber: number; episodes: EpisodeRating[] }

function ratingColor(rating: number) {
  if (!rating) return "bg-zinc-800 text-zinc-400"
  if (rating >= 9) return "bg-green-800 text-white"
  if (rating >= 8) return "bg-green-600 text-white"
  if (rating >= 7) return "bg-amber-400 text-black"
  if (rating >= 6) return "bg-orange-500 text-black"
  return "bg-red-600 text-white"
}

export function EpisodeRatingsDialog({ seriesId, seriesTitle }: {
  seriesId: string
  seriesTitle: string
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [ratings, setRatings] = useState<RatedSeason[]>([])
  const [error, setError] = useState("")

  const openRatings = async () => {
    setIsOpen(true)
    if (ratings.length || isLoading) return
    setIsLoading(true)
    setError("")
    try {
      const response = await fetch(`/api/series/${seriesId}/ratings`)
      if (!response.ok) throw new Error("Unable to load ratings")
      const data = await response.json()
      setRatings(data.seasons || [])
    } catch {
      setError("Episode ratings could not be loaded. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const close = () => setIsOpen(false)
  const maxEpisodes = Math.max(0, ...ratings.map((season) => season.episodes.length))

  return (
    <>
      <button type="button" onClick={openRatings} aria-label="Episode ratings" title="Ratings" className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/10 hover:text-white">
        <Star className="h-4 w-4" /><span className="hidden sm:inline">Ratings</span>
      </button>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
          <section role="dialog" aria-modal="true" aria-labelledby="episode-ratings-title" className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl">
            <header className="flex items-start justify-between border-b border-white/10 p-5 sm:p-6">
              <div>
                <h2 id="episode-ratings-title" className="text-xl font-black sm:text-2xl">Episode Ratings</h2>
                <p className="mt-1 text-sm text-gray-500">{seriesTitle}</p>
              </div>
              <button type="button" onClick={close} aria-label="Close ratings" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-gray-300 transition hover:bg-white/20 hover:text-white"><X className="h-5 w-5" /></button>
            </header>

            <div className="flex flex-wrap gap-x-4 gap-y-2 px-5 py-4 text-xs text-gray-400 sm:px-6">
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-green-800" />9.0+</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-green-600" />8.0–8.9</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-amber-400" />7.0–7.9</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-orange-500" />6.0–6.9</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-red-600" />&lt;6.0</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-zinc-800" />Not rated</span>
            </div>

            {isLoading ? (
              <div className="flex min-h-48 items-center justify-center text-sm text-gray-400">Loading TMDB ratings…</div>
            ) : error ? (
              <div className="flex min-h-48 items-center justify-center text-sm text-red-300">{error}</div>
            ) : (
              <div className="overflow-auto p-4 sm:p-6">
                <div className="mx-auto w-max">
                  <div className="mb-2 grid gap-1" style={{ gridTemplateColumns: `40px repeat(${ratings.length}, 52px)` }}>
                    <span />
                    {ratings.map((season) => <span key={season.seasonNumber} className="text-center text-xs font-bold text-gray-400">S{season.seasonNumber}</span>)}
                  </div>
                  <div className="space-y-1">
                    {Array.from({ length: maxEpisodes }, (_, index) => index + 1).map((episodeNumber) => (
                      <div key={episodeNumber} className="grid items-center gap-1" style={{ gridTemplateColumns: `40px repeat(${ratings.length}, 52px)` }}>
                        <span className="pr-2 text-right text-xs font-semibold text-gray-500">E{episodeNumber}</span>
                        {ratings.map((season) => {
                          const episode = season.episodes.find((item) => item.episodeNumber === episodeNumber)
                          const score = episode?.voteCount ? episode.rating : 0
                          return (
                            <button
                              key={season.seasonNumber}
                              type="button"
                              disabled={!episode}
                              aria-label={episode ? `Season ${season.seasonNumber}, episode ${episodeNumber}, ${score ? score.toFixed(1) : "not rated"}` : `No episode ${episodeNumber} in season ${season.seasonNumber}`}
                              onClick={() => { if (episode) { close(); router.push(`/series/${seriesId}?season=${season.seasonNumber}&episode=${episodeNumber}#player`) } }}
                              className={`h-10 w-[52px] rounded-lg text-sm font-bold transition hover:brightness-110 disabled:cursor-default ${ratingColor(score)}`}
                            >
                              {episode ? (score ? score.toFixed(1) : "–") : ""}
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
