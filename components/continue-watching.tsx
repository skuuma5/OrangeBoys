import { Play, Info, Plus } from "lucide-react"
import Link from "next/link"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { DragScrollRow } from "./drag-scroll-row"

export async function ContinueWatching() {
  const session = await getServerSession(authOptions)
  const history = session?.user?.id ? await prisma.history.findMany({
    where: { userId: session.user.id },
    include: { content: true },
    orderBy: { updatedAt: "desc" },
    take: 20,
  }) : []

  // Deduplicate: keep only the most recent entry per tmdbId
  const seen = new Set<string>()
  const deduped = history.filter((item: any) => {
    const key = `${item.content.tmdbId}-${item.content.type}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, 10)

  const items = deduped.map((item: any) => ({
    id: item.id,
    title: item.content.title,
    info: item.season
      ? `S${item.season} E${item.episode || 1} · "${item.content.title}"`
      : "Movie",
    timeLeft: item.duration ? Math.round(((100 - item.progress) / 100) * item.duration) : null,
    progress: item.progress,
    image: item.content.backdropUrl || item.content.posterUrl,
    href: item.season
      ? `/${item.content.type}/${item.content.tmdbId}?season=${item.season}&episode=${item.episode || 1}#player`
      : `/movie/${item.content.tmdbId}#player`,
    detailHref: item.season
      ? `/${item.content.type}/${item.content.tmdbId}`
      : `/movie/${item.content.tmdbId}`,
    tmdbId: item.content.tmdbId,
    type: item.content.type,
    season: item.season,
    episode: item.episode,
  }))

  if (items.length === 0) return null

  return (
    <div className="w-full px-5 py-6 sm:px-8 md:px-12 lg:px-16 lg:py-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <span className="h-6 w-1.5 rounded-full bg-primary" />
          Continue Watching
          <Link
            href="/history"
            className="ml-1 text-xs font-medium text-white/40 transition hover:text-primary"
          >
            &rsaquo; See all
          </Link>
        </h2>
        <Link
          href="/history"
          aria-label="Edit watch history"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          {/* pencil icon */}
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
          </svg>
        </Link>
      </div>

      <DragScrollRow className="flex gap-5 pb-4 hide-scrollbar">
        {items.map((item) => (
          <div key={item.id} className="group relative w-[280px] shrink-0 sm:w-[340px] lg:w-[380px]">
            {/* Card */}
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-zinc-900 shadow-xl transition-all duration-300">
              <img
                src={item.image}
                alt={item.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              {/* Dark overlay on hover */}
              <div className="absolute inset-0 bg-black/0 transition-all duration-300 group-hover:bg-black/50" />

              {/* Title badge top-left */}
              <div className="absolute left-3 top-3">
                <div className="glassmorphism max-w-[180px] rounded-xl px-3 py-1.5">
                  <h3 className="truncate text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-[10px] text-gray-300">
                    {item.season ? `S${item.season} E${item.episode || 1}` : "Movie"}
                  </p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/10">
                <div
                  className="h-full bg-primary shadow-[0_0_10px_rgba(255,106,0,0.8)]"
                  style={{ width: `${item.progress}%` }}
                />
              </div>

              {/* Hover overlay with controls */}
              <div className="absolute inset-x-0 bottom-0 translate-y-full pb-6 pt-8 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                style={{ background: "linear-gradient(to top, rgba(0,0,0,0.9) 70%, transparent)" }}
              >
                {item.timeLeft && (
                  <p className="mb-2 px-4 text-xs text-white/60">
                    {item.timeLeft < 60
                      ? `${item.timeLeft}m left`
                      : `${Math.floor(item.timeLeft / 60)}hr ${item.timeLeft % 60}m left`}
                  </p>
                )}
                <div className="flex items-center gap-2.5 px-4">
                  <Link
                    href={item.href}
                    className="flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition hover:bg-white/90"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Resume
                  </Link>
                  <Link
                    href={item.detailHref}
                    className="flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20"
                  >
                    <Info className="h-3.5 w-3.5" />
                    More Info
                  </Link>
                  <button
                    type="button"
                    aria-label="Add to list"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </DragScrollRow>
    </div>
  )
}
