import type { Content } from "@/types"
import { CatalogFilters } from "@/components/catalog-filters"
import { CatalogHero } from "@/components/catalog-hero"
import { ContentGrid } from "@/components/content-grid"
import { PageEdgeBlur } from "@/components/page-edge-blur"
import { UpcomingSection } from "@/components/upcoming-section"
import {
  getCatalogContent,
  getComingSoonMovies,
  getTMDBTitleLogo,
  getUpcomingMovies,
} from "@/lib/tmdb"

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: { genre?: string; sort?: string; year?: string }
}) {
  const [movies, upcomingMovies] = await Promise.all([
    getCatalogContent("movie", {
      genre: searchParams.genre,
      sort: searchParams.sort,
      year: searchParams.year,
    }),
    getUpcomingMovies().catch((): Content[] => []),
  ])

  const upcomingIds = new Set<string>(upcomingMovies.map((item: Content) => item.id))
  const [comingSoonMovies, heroItems] = await Promise.all([
    getComingSoonMovies(upcomingIds).catch((): Content[] => []),
    Promise.all(
      movies.slice(0, 7).map(async (item: Content) => ({
        ...item,
        titleLogo: await getTMDBTitleLogo("movie", item.id),
      }))
    ),
  ])

  return (
    <div className="min-h-screen pb-20">
      <CatalogHero title="Movies" items={heroItems} />

      <div className="relative z-20 -mt-4">
      <PageEdgeBlur />
      <div className="w-full px-5 pt-2 sm:px-8 md:px-12 lg:px-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <a href="/category/movie/popular" className="rounded-full border border-primary bg-primary px-5 py-2 text-sm font-bold text-white">Popular</a>
            <a href="/category/movie/trending" className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-bold text-white hover:border-primary/50">Trending</a>
            <a href="/category/movie/top_rated" className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-bold text-white hover:border-primary/50">Top Rated</a>
          </div>
          <div className="flex items-center gap-2">
            <CatalogFilters mediaType="movie" />
          </div>
        </div>
      </div>

      {upcomingMovies.length > 0 && (
        <UpcomingSection
          title="Upcoming"
          items={upcomingMovies}
          href="/category/movie/upcoming"
          variant="upcoming"
        />
      )}

      {comingSoonMovies.length > 0 && (
        <UpcomingSection
          title="Coming Soon"
          items={comingSoonMovies}
          variant="coming-soon"
        />
      )}

      <div className="w-full px-5 pt-4 sm:px-8 md:px-12 lg:px-16">
        <ContentGrid
          items={movies}
          mediaType="movie"
          genre={searchParams.genre}
          sort={searchParams.sort}
          year={searchParams.year}
        />
      </div>
      </div>
    </div>
  )
}
