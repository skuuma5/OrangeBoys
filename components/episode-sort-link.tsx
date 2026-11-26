import Link from "next/link"

export function EpisodeSortLink({
  seriesId,
  season,
  episode,
  sort,
  children,
}: {
  seriesId: string
  season: number
  episode: number
  sort: "oldest" | "newest"
  children: React.ReactNode
}) {
  return (
    <Link
      href={`/series/${seriesId}?season=${season}&episode=${episode}&sort=${sort}#episodes`}
      aria-label={`Sort episodes by ${sort}`}
      title={sort === "newest" ? "Newest" : "Oldest"}
      className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/10 hover:text-white"
    >
      {children}
    </Link>
  )
}
