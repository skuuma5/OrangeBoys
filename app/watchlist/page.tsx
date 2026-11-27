import WatchlistCoverflow, { type CoverflowSlide } from "@/components/watchlist-coverflow"
import { ContentGrid } from "@/components/content-grid"
import { WatchlistEmptyRecommendations } from "@/components/watchlist-empty-recommendations"
import { getPopularAnime, getPopularMovies, getPopularTV } from "@/lib/tmdb"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import type { Content } from "@/types"

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default async function WatchlistPage() {
  const session = await getServerSession(authOptions)
  const user = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { watchlist: true },
      })
    : null
  const watchlist = (user?.watchlist || []).map((item: any) => ({
    ...item,
    id: item.tmdbId,
  }))

  // Always fetch random TMDB content for the coverflow hero (7 slides)
  const [movies, series, anime] = await Promise.all([
    getPopularMovies().catch((): Content[] => []),
    getPopularTV().catch((): Content[] => []),
    getPopularAnime().catch((): Content[] => []),
  ])

  // Build 7 interleaved random slides from movies + series + anime
  const mShuffled = shuffleArray(movies as Content[])
  const sShuffled = shuffleArray(series as Content[])
  const aShuffled = shuffleArray(anime as Content[])
  const coverflowSlides: CoverflowSlide[] = []
  const seenCoverflow = new Set<string>()
  const pools = [mShuffled, sShuffled, aShuffled]
  const maxCf = Math.max(mShuffled.length, sShuffled.length, aShuffled.length)
  for (let i = 0; i < maxCf && coverflowSlides.length < 7; i++) {
    for (const pool of pools) {
      const item = pool[i]
      if (item && item.posterUrl && !seenCoverflow.has(`${item.type}:${item.id}`)) {
        seenCoverflow.add(`${item.type}:${item.id}`)
        coverflowSlides.push({
          id: `${item.type}-${item.id}`,
          title: item.title,
          image: item.posterUrl,
          href: `/${item.type}/${item.id}`,
          type: item.type,
        })
        if (coverflowSlides.length >= 7) break
      }
    }
  }

  // Build the recommendations grid for the empty state
  let emptyRecommendations: Content[] = []
  if (watchlist.length === 0) {
    const seen = new Set<string>()
    const maxLen = Math.max(mShuffled.length, sShuffled.length, aShuffled.length)
    for (let i = 0; i < maxLen && emptyRecommendations.length < 12; i++) {
      for (const pool of [mShuffled, sShuffled, aShuffled]) {
        const candidate = pool[i]
        if (candidate && !seen.has(`${candidate.type}:${candidate.id}`)) {
          seen.add(`${candidate.type}:${candidate.id}`)
          emptyRecommendations.push(candidate)
          if (emptyRecommendations.length >= 12) break
        }
      }
    }
  }

  return (
    <div className="min-h-screen pb-28 pt-20">
      {watchlist.length > 0 ? (
        <div className="container mx-auto px-4 md:px-8">
          {/* Coverflow hero with watchlist posters */}
          <WatchlistCoverflow
            slides={watchlist
              .filter((item: any) => item.posterUrl)
              .slice(0, 7)
              .map((item: any) => ({
                id: `${item.type}-${item.id}`,
                title: item.title,
                image: item.posterUrl,
                href: `/${item.type}/${item.id}`,
                type: item.type,
              }))}
          />

          <div className="mb-6 flex items-center gap-2">
            <span className="h-6 w-1.5 rounded-full bg-primary" />
            <h2 className="text-2xl font-bold text-white">
              My List
              <span className="ml-2 text-base font-normal text-white/40">
                ({watchlist.length})
              </span>
            </h2>
          </div>
          <ContentGrid items={watchlist} />
        </div>
      ) : (
        <div className="container mx-auto px-4 md:px-8">
          {/* Coverflow hero with random TMDB posters */}
          <WatchlistCoverflow slides={coverflowSlides} />

          {/* Empty state title */}
          <div className="mb-8 flex flex-col items-center gap-1 text-center">
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              Your List is Empty
            </h1>
            <p className="text-sm text-white/50">
              Add your favorites with one click below
            </p>
          </div>

          {/* Recommendations grid */}
          <WatchlistEmptyRecommendations items={emptyRecommendations} />
        </div>
      )}
    </div>
  )
}
