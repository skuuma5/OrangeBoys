import { fetchTMDB, getTMDBImageUrl, mapTMDBContent } from "@/lib/tmdb"
import { AnimeByGenre, type AnimeGenreCardData } from "@/components/anime-by-genre"
import { Skeleton } from "@/components/ui/skeleton"
import type { Content } from "@/types"

const genres = [
  {
    id: "action",
    name: "Action",
    accentColor: "#DC2626",
    titles: ["Attack on Titan", "Jujutsu Kaisen", "Demon Slayer", "Chainsaw Man", "Solo Leveling"],
  },
  {
    id: "adventure",
    name: "Adventure",
    accentColor: "#16A34A",
    titles: ["One Piece", "Hunter x Hunter", "Made in Abyss", "Fullmetal Alchemist: Brotherhood", "Mushoku Tensei"],
  },
  {
    id: "comedy",
    name: "Comedy",
    accentColor: "#D97706",
    titles: ["Gintama", "Kaguya-sama: Love Is War", "Spy x Family", "The Disastrous Life of Saiki K.", "KonoSuba"],
  },
  {
    id: "drama",
    name: "Drama",
    accentColor: "#7C3AED",
    titles: ["Your Lie in April", "Clannad: After Story", "Vinland Saga", "Violet Evergarden", "A Silent Voice"],
  },
  {
    id: "fantasy",
    name: "Fantasy",
    accentColor: "#2563EB",
    titles: ["Frieren: Beyond Journey's End", "Re:Zero", "Mushoku Tensei", "Overlord", "That Time I Got Reincarnated as a Slime"],
  },
  {
    id: "romance",
    name: "Romance",
    accentColor: "#E11D48",
    titles: ["Fruits Basket", "Horimiya", "Kaguya-sama: Love Is War", "Your Name", "The Dangers in My Heart"],
  },
]

type TMDBSearchResult = {
  id: number
  media_type: "movie" | "tv"
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  original_language?: string
  genre_ids?: number[]
  poster_path: string | null
  backdrop_path: string | null
  vote_average?: number
}

const normalize = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "")
const movieTitles = new Set(["Your Name", "A Silent Voice"])

async function findAnime(title: string): Promise<Content | null> {
  const data = await fetchTMDB("/search/multi", { query: title, language: "en-US", page: "1" })
  const results: TMDBSearchResult[] = data.results || []
  const desiredMediaType = movieTitles.has(title) ? "movie" : "tv"
  const anime = results.filter((item) => item.media_type === desiredMediaType && item.genre_ids?.includes(16))
  const needle = normalize(title)
  const primaryTitle = (item: TMDBSearchResult) => item.title || item.name || ""
  const match =
    anime.find((item) => normalize(primaryTitle(item)) === needle || normalize(item.original_name || item.original_title || "") === needle) ??
    anime.find((item) => {
      const name = normalize(primaryTitle(item))
      const originalName = normalize(item.original_name || item.original_title || "")
      return name.startsWith(needle) || needle.startsWith(name) || originalName.startsWith(needle) || needle.startsWith(originalName)
    }) ??
    anime[0]

  if (!match) return null
  return {
    ...mapTMDBContent(match, match.media_type === "movie" ? "movie" : "anime"),
    // Use the requested editorial title in the list while preserving the TMDB ID and rating.
    title,
    backdropUrl: getTMDBImageUrl(match.backdrop_path, "backdrop"),
    posterUrl: getTMDBImageUrl(match.poster_path, "poster"),
    hasBackdrop: Boolean(match.backdrop_path),
    hasPoster: Boolean(match.poster_path),
  } as Content
}

export function AnimeByGenreSkeleton() {
  return (
    <section className="py-5 md:py-7" aria-label="Loading anime by genre" aria-busy="true">
      <div className="mb-3 flex items-center gap-2 px-5 sm:px-8 md:px-12 lg:px-16">
        <span className="h-6 w-1.5 rounded-full bg-primary/60" />
        <Skeleton className="h-7 w-44 rounded-lg" />
      </div>
      <div className="hide-scrollbar flex gap-4 overflow-hidden px-5 py-6 sm:px-8 md:px-12 lg:px-16">
        {genres.map((genre) => (
          <div
            key={genre.id}
            className="flex h-[240px] w-[250px] shrink-0 flex-col justify-between rounded-[18px] border border-white/10 bg-zinc-950 p-4 sm:h-[270px] sm:w-[288px] md:h-[286px] md:w-[320px]"
          >
            <Skeleton className="h-36 w-full rounded-xl sm:h-44" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-28 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export async function AnimeByGenreSection() {
  const animeByTitle = new Map<string, Content | null>()
  const titles = Array.from(new Set(genres.flatMap((genre) => genre.titles)))
  await Promise.all(titles.map(async (title) => {
    try {
      animeByTitle.set(title, await findAnime(title))
    } catch {
      animeByTitle.set(title, null)
    }
  }))

  const results: AnimeGenreCardData[] = genres.map((genre) => {
    const items = genre.titles
      .map((title) => animeByTitle.get(title))
      .filter((item): item is Content => Boolean(item))
    const artwork = items
      .filter((item) => item.hasBackdrop && item.hasPoster)
      .map((item) => ({ id: item.id, posterUrl: item.posterUrl, backdropUrl: item.backdropUrl, hasPoster: item.hasPoster }))

    return {
      id: genre.id,
      name: genre.name,
      accentColor: genre.accentColor,
      items,
      artwork,
      error: items.length !== genre.titles.length,
    }
  })

  return <AnimeByGenre genres={results} />
}
