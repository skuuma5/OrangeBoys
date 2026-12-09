import type { Content } from "@/types"
import { CatalogFilters } from "@/components/catalog-filters"
import { CatalogHero } from "@/components/catalog-hero"
import { ContentGrid } from "@/components/content-grid"
import { PageEdgeBlur } from "@/components/page-edge-blur"
import { UpcomingSection } from "@/components/upcoming-section"
import {
  getCatalogContent,
  getComingSoonTV,
  getTMDBTitleLogo,
  getUpcomingTV,
} from "@/lib/tmdb"

export default async function SeriesPage({
  searchParams,
}: {
  searchParams: { genre?: string; sort?: string; year?: string }
}) {
  const [series, upcomingSeries] = await Promise.all([
    getCatalogContent("tv", {
      genre: searchParams.genre,
      sort: searchParams.sort,
      year: searchParams.year,
    }),
    getUpcomingTV().catch((): Content[] => []),
  ])

  const upcomingIds = new Set<string>(upcomingSeries.map((item: Content) => item.id))
  const [comingSoonSeries, heroItems] = await Promise.all([
    getComingSoonTV(upcomingIds).catch((): Content[] => []),
    Promise.all(
      series.slice(0, 7).map(async (item: Content) => ({
        ...item,
        titleLogo: await getTMDBTitleLogo("tv", item.id),
      }))
    ),
  ])

  return (
    <div className="min-h-screen pb-20">
      <CatalogHero title="Shows" items={heroItems} />

      <div className="relative z-20 -mt-4">
      <PageEdgeBlur />
      <div className="w-full px-5 pt-2 sm:px-8 md:px-12 lg:px-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <a href="/category/tv/popular" className="rounded-full border border-primary bg-primary px-5 py-2 text-sm font-bold text-white">Popular</a>
            <a href="/category/tv/trending" className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-bold text-white hover:border-primary/50">Trending</a>
            <a href="/category/tv/top_rated" className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-bold text-white hover:border-primary/50">Top Rated</a>
          </div>
          <div className="flex items-center gap-2">
            <CatalogFilters mediaType="tv" />
          </div>
        </div>
      </div>

      {upcomingSeries.length > 0 && (
        <UpcomingSection
          title="Upcoming"
          items={upcomingSeries}
          href="/category/tv/upcoming"
          variant="upcoming"
        />
      )}

      {comingSoonSeries.length > 0 && (
        <UpcomingSection
          title="Coming Soon"
          items={comingSoonSeries}
          variant="coming-soon"
        />
      )}

      <div className="w-full px-5 pt-4 sm:px-8 md:px-12 lg:px-16">
        <ContentGrid
          items={series}
          mediaType="tv"
          genre={searchParams.genre}
          sort={searchParams.sort}
          year={searchParams.year}
        />
      </div>
      </div>
    </div>
  )
}
