import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getPopularAnime,
  getPopularMovies,
  getPopularTV,
  getTopRatedMovies,
  getTopRatedTV,
  getTrendingMovies,
  getTrendingTV,
} from "@/lib/tmdb";
import type { Content } from "@/types";
import {
  WATCHLIST_RECOMMENDATION_COUNT,
  getWatchlistContentKey,
  pickRandomRecommendations,
} from "@/lib/watchlist-recommendations";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const excludeParam = searchParams.get("exclude") || "";
  const excludedKeys = new Set(
    excludeParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const savedKeys = new Set<string>();
  const session = await getServerSession(authOptions);
  if (session?.user?.id) {
    const entries = await prisma.watchlistItem.findMany({
      where: { userId: session.user.id },
      include: { content: { select: { type: true, tmdbId: true, id: true } } },
    });
    for (const entry of entries) {
      const key = getWatchlistContentKey(entry.content);
      savedKeys.add(key);
      excludedKeys.add(key);
    }
  }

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
  ]);

  const pools: Content[][] = [
    [...popularMovies, ...trendingMovies, ...topRatedMovies],
    [...popularSeries, ...trendingSeries, ...topRatedSeries],
    popularAnime,
  ];

  let items = pickRandomRecommendations(
    pools,
    excludedKeys,
    WATCHLIST_RECOMMENDATION_COUNT
  );

  // If the exclude history exhausted the entire pool, fall back to excluding only saved watchlist items
  if (items.length === 0) {
    items = pickRandomRecommendations(
      pools,
      savedKeys,
      WATCHLIST_RECOMMENDATION_COUNT
    );
  }

  return NextResponse.json(
    { items },
    { headers: { "Cache-Control": "no-store" } }
  );
}
