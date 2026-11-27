import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getMovieRecommendations, getTVRecommendations } from "@/lib/tmdb"
import { ContentSection } from "./content-section"

export async function BecauseYouWatched() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null

  const latest = await prisma.history.findFirst({
    where: { userId: session.user.id },
    include: { content: true },
    orderBy: { updatedAt: "desc" },
  })
  if (!latest?.content?.tmdbId) return null

  const items =
    latest.content.type === "series" || latest.content.type === "anime"
      ? await getTVRecommendations(latest.content.tmdbId).catch(() => [])
      : await getMovieRecommendations(latest.content.tmdbId).catch(() => [])

  if (items.length === 0) return null

  return (
    <div className="space-y-1">
      <div className="w-full px-5 pt-5 sm:px-8 md:px-12 lg:px-16">
        <h2 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
          <span className="h-6 w-1.5 shrink-0 rounded-full bg-primary" />
          <span className="shrink-0">Because you watched</span>
          <span className="min-w-0 max-w-full truncate text-primary sm:max-w-[440px]">
            {latest.content.title}
          </span>
        </h2>
      </div>
      <ContentSection title="" items={items.slice(0, 12)} />
    </div>
  )
}
