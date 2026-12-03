import { WatchlistEmptyRecommendations } from "@/components/watchlist-empty-recommendations"
import {
  getPopularAnime,
  getPopularMovies,
  getPopularTV,
  getTopRatedMovies,
  getTopRatedTV,
  getTrendingMovies,
  getTrendingTV,
} from "@/lib/tmdb"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import type { Content, ContentType } from "@/types"
import {
  WATCHLIST_RECOMMENDATION_COUNT,
  dedupeWatchlistItems,
  getWatchlistContentKey,
  pickRandomRecommendations,
} from "@/lib/watchlist-recommendations"
import { normalizeWatchlistStatus } from "@/lib/watchlist-status"

export const dynamic = "force-dynamic"

export default async function WatchlistPage() {
  const session = await getServerSession(authOptions)
  const entries = session?.user?.id
    ? await prisma.watchlistItem.findMany({
        where: { userId: session.user.id },
        include: { content: true },
        orderBy: { updatedAt: "desc" },
      })
    : []

  const watchlist: Content[] = dedupeWatchlistItems(
    entries.map((entry) => ({
      id: entry.content.tmdbId || entry.content.id,
      title: entry.content.title,
      originalTitle: entry.content.originalTitle ?? undefined,
      description: entry.content.description,
      type: entry.content.type as ContentType,
      releaseDate: entry.content.releaseDate,
      rating: entry.content.rating,
      duration: entry.content.duration ?? undefined,
      genres: [],
      backdropUrl: entry.content.backdropUrl,
      posterUrl: entry.content.posterUrl,
      trailerUrl: entry.content.trailerUrl ?? undefined,
      status: entry.content.status ?? undefined,
      watchStatus: normalizeWatchlistStatus(entry.status),
    }))
  )

  const savedKeys = new Set(
    watchlist.map((item) => getWatchlistContentKey(item))
  )

  const [
    popularMovies,
    trendingMovies,
    topRatedMovies,
    popularSeries,
    trendingSeries,
    topRatedSeries,
    popularAnime,
  ] = await Promise.all([
    getPopularMovies().catch((): Content[] => []),
    getTrendingMovies().catch((): Content[] => []),
    getTopRatedMovies().catch((): Content[] => []),
    getPopularTV().catch((): Content[] => []),
    getTrendingTV().catch((): Content[] => []),
    getTopRatedTV().catch((): Content[] => []),
    getPopularAnime().catch((): Content[] => []),
  ])

  const recommendations = pickRandomRecommendations(
    [
      [...popularMovies, ...trendingMovies, ...topRatedMovies],
      [...popularSeries, ...trendingSeries, ...topRatedSeries],
      popularAnime,
    ],
    savedKeys,
    WATCHLIST_RECOMMENDATION_COUNT
  )

  return (
    <div className="min-h-screen pb-28 pt-24">
      <div className="container mx-auto px-4 md:px-8">
        <WatchlistEmptyRecommendations
          items={recommendations}
          initialWatchlist={watchlist}
        />
      </div>
    </div>
  )
}
