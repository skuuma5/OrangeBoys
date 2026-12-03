import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getMovieRecommendations, getTVRecommendations } from "@/lib/tmdb"
import { BecauseYouWatchedClient } from "./because-you-watched-client"
import type { Content } from "@/types"

export async function BecauseYouWatched() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null

  const history = await prisma.history.findMany({
    where: {
      userId: session.user.id,
      content: { tmdbId: { not: null } },
    },
    include: { content: true },
    orderBy: { updatedAt: "desc" },
    take: 30,
  })

  const seen = new Set<string>()
  const watchedTitles = history.flatMap((entry) => {
    const tmdbId = entry.content.tmdbId
    if (!tmdbId) return []

    const key = `${entry.content.type}:${tmdbId}`
    if (seen.has(key)) return []
    seen.add(key)

    return [{
      historyId: entry.id,
      tmdbId,
      title: entry.content.title,
      type: entry.content.type as "movie" | "series" | "anime",
    }]
  })

  const latest = watchedTitles[0]
  if (!latest) return null

  let initialItems: Content[] = []
  let initialError: string | null = null
  try {
    initialItems = (
      latest.type === "series" || latest.type === "anime"
        ? await getTVRecommendations(latest.tmdbId)
        : await getMovieRecommendations(latest.tmdbId)
    ).slice(0, 12)
  } catch (error) {
    console.error("Could not load initial watch-history recommendations:", error)
    initialError = "Could not load recommendations. Please try another title."
  }

  return (
    <BecauseYouWatchedClient
      watchedTitles={watchedTitles}
      initialItems={initialItems}
      initialError={initialError}
    />
  )
}
