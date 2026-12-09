import { Suspense } from "react"
import { Content } from "@/types"
import { Hero } from "@/components/hero"
import { ContentSection } from "@/components/content-section"
import { ProviderSection } from "@/components/provider-section"
import { ProviderContentSections } from "@/components/provider-content-sections"
import { ContinueWatching } from "@/components/continue-watching"
import { BecauseYouWatched } from "@/components/because-you-watched"
import { TopTenSection } from "@/components/top-ten-section"
import { AnimeByGenreSection, AnimeByGenreSkeleton } from "@/components/anime-by-genre-section"
import { PageEdgeBlur } from "@/components/page-edge-blur"
import {
  getTrendingMovies,
  getTrendingTV,
  getPopularAnime,
  getNowPlayingMovies,
  getUpcomingMovies,
  getTopRatedMovies,
  getTopRatedTV,
  getGenreMovies,
  getProviderContent,
  getTMDBTitleLogo,
  getWatchProviders,
} from "@/lib/tmdb"

export default async function Home() {
  const [
    trendingMovies,
    trendingSeries,
    trendingAnime,
    nowPlayingMovies,
    upcomingMovies,
    topRatedMovies,
    topRatedSeries,
    actionMovies,
    horrorMovies,
    comedyMovies,
    providerMovies,
    providerSeries,
    watchProviders,
  ] = await Promise.all([
    getTrendingMovies().catch((): Content[] => []),
    getTrendingTV().catch((): Content[] => []),
    getPopularAnime().catch((): Content[] => []),
    getNowPlayingMovies().catch((): Content[] => []),
    getUpcomingMovies().catch((): Content[] => []),
    getTopRatedMovies().catch((): Content[] => []),
    getTopRatedTV().catch((): Content[] => []),
    getGenreMovies(28).catch((): Content[] => []),
    getGenreMovies(27).catch((): Content[] => []),
    getGenreMovies(35).catch((): Content[] => []),
    getProviderContent("8", "movie").catch((): Content[] => []),
    getProviderContent("8", "tv").catch((): Content[] => []),
    getWatchProviders(),
  ])

  const heroItems = await Promise.all(
    trendingMovies.slice(0, 7).map(async (item: Content) => ({
      ...item,
      titleLogo: await getTMDBTitleLogo("movie", item.id),
    }))
  )
  const featuredContent = heroItems[0] || trendingMovies[0]

  return (
    <div className="flex flex-col gap-0">
      <Hero content={featuredContent} items={heroItems} />

      <div className="relative z-20 -mt-28 space-y-4 pb-20 sm:-mt-32 lg:-mt-36 lg:space-y-6">
        <ContinueWatching />
        <BecauseYouWatched />
        <ProviderSection initialProviders={watchProviders} />

        {/* Top 10 Today */}
        <TopTenSection
          title="Top 10 Today"
          items={trendingMovies}
          href="/category/movie/top10"
        />

        {/* Trending Movies */}
        <ContentSection
          title="Trending Movies"
          items={trendingMovies}
          href="/category/movie/trending"
        />

        {/* Popular TV Series */}
        <ContentSection
          title="Popular TV Series"
          items={trendingSeries}
          href="/category/tv/popular"
        />

        {/* Now Playing in Theaters */}
        {nowPlayingMovies.length > 0 && (
          <ContentSection
            title="Now Playing in Theaters"
            items={nowPlayingMovies}
            href="/category/movie/now_playing"
          />
        )}

        {/* Top Rated Movies */}
        {topRatedMovies.length > 0 && (
          <ContentSection
            title="Top Rated Movies"
            items={topRatedMovies}
            href="/category/movie/top_rated"
          />
        )}

        {/* Top Rated TV Series */}
        {topRatedSeries.length > 0 && (
          <ContentSection
            title="Top Rated TV Series"
            items={topRatedSeries}
            href="/category/tv/top_rated"
          />
        )}

        {/* Upcoming Releases */}
        {upcomingMovies.length > 0 && (
          <ContentSection
            title="Upcoming Releases"
            items={upcomingMovies}
            href="/category/movie/upcoming"
          />
        )}

        {/* Trending Anime */}
        <ContentSection
          title="Trending Anime"
          items={trendingAnime}
          href="/category/anime/trending"
        />

        <Suspense fallback={<AnimeByGenreSkeleton />}>
          <AnimeByGenreSection />
        </Suspense>

        {/* Action & Adventure */}
        {actionMovies.length > 0 && (
          <ContentSection
            title="Action & Adventure"
            items={actionMovies}
            href="/category/movie/action"
          />
        )}

        <ProviderContentSections
          initialMovies={providerMovies}
          initialProviderId="8"
          initialSeries={providerSeries}
          providers={watchProviders}
        />

        {/* Horror & Thriller */}
        {horrorMovies.length > 0 && (
          <ContentSection
            title="Horror & Thriller"
            items={horrorMovies}
            href="/category/movie/horror"
          />
        )}

        {/* Comedy Hits */}
        {comedyMovies.length > 0 && (
          <ContentSection
            title="Comedy Hits"
            items={comedyMovies}
            href="/category/movie/comedy"
          />
        )}

        <PageEdgeBlur />
      </div>
    </div>
  )
}
