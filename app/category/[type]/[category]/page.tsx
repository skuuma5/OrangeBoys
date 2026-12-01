import { getDiscoverContent } from "@/lib/tmdb"
import { ContentGrid } from "@/components/content-grid"

const categoryTitleMap: Record<string, string> = {
  popular: "Popular",
  trending: "Trending",
  top_rated: "Top Rated",
  now_playing: "Now Playing in Theaters",
  upcoming: "Upcoming Releases",
  top10: "Top 10 Today",
  action: "Action & Adventure",
  scifi: "Sci-Fi & Fantasy",
  horror: "Horror & Thriller",
  comedy: "Comedy Hits",
  animation: "Animation",
}

export default async function CategoryPage({
  params,
}: {
  params: { type: "movie" | "tv" | "anime"; category: string }
}) {
  const type = params.type === "anime" ? "anime" : params.type === "tv" ? "tv" : "movie"
  const items = await getDiscoverContent(type, params.category)
  const featured = items[0]

  const typeName = params.type === "tv" ? "Series" : params.type === "anime" ? "Anime" : "Movies"
  const baseTitle = categoryTitleMap[params.category] || params.category.replace(/[-_]/g, " ")

  let label = baseTitle
  if (["popular", "trending", "top_rated", "action", "scifi", "horror", "comedy"].includes(params.category)) {
    label = `${baseTitle} ${typeName}`
  }

  return (
    <div className="min-h-screen pb-20">
      {featured && (
        <section className="relative flex h-[68svh] min-h-[480px] items-end overflow-hidden lg:h-[75svh]">
          <img src={featured.backdropUrl} alt="" className="absolute inset-0 h-full w-full object-cover object-center" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/45 to-black/20" />
          <div className="relative z-10 w-full px-5 pb-10 sm:px-8 md:px-12 lg:px-16">
            <h1 className="text-4xl font-black tracking-tight md:text-6xl">{label}</h1>
          </div>
        </section>
      )}
      <div className="w-full px-5 pt-10 sm:px-8 md:px-12 lg:px-16">
        {!featured && <h1 className="mb-10 text-4xl font-black md:text-6xl">{label}</h1>}
        <ContentGrid
          items={items}
          mediaType={type}
          category={params.category}
        />
      </div>
    </div>
  )
}
