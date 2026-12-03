import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { ContinueWatchingRow } from "./continue-watching-row"

export async function ContinueWatching() {
  const session = await getServerSession(authOptions)
  const history = session?.user?.id
    ? await prisma.history.findMany({
        where: { userId: session.user.id },
        include: { content: true },
        orderBy: { updatedAt: "desc" },
        take: 20,
      })
    : []

  // Deduplicate: keep only the most recent entry per tmdbId
  const seen = new Set<string>()
  const deduped = history.filter((item) => {
    const key = `${item.content.tmdbId}-${item.content.type}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, 10)

  const items = deduped.map((item) => ({
    id: item.id,
    tmdbId: item.content.tmdbId || item.content.id,
    type: item.content.type as "movie" | "series" | "anime",
    title: item.content.title,
    progress: Math.max(0, Math.min(100, item.progress)),
    image: item.content.backdropUrl || item.content.posterUrl,
    description: item.content.description || "",
    releaseDate: item.content.releaseDate || "",
    rating: Number(item.content.rating || 0),
    posterUrl: item.content.posterUrl || item.content.backdropUrl,
    backdropUrl: item.content.backdropUrl || item.content.posterUrl,
    href: item.season
      ? `/${item.content.type}/${item.content.tmdbId}?season=${item.season}&episode=${item.episode || 1}#player`
      : `/movie/${item.content.tmdbId}#player`,
    detailHref: item.season
      ? `/${item.content.type}/${item.content.tmdbId}`
      : `/movie/${item.content.tmdbId}`,
    season: item.season,
    episode: item.episode,
  }))

  if (items.length === 0) return null

  return <ContinueWatchingRow initialItems={items} />
}
