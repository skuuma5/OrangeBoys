import { getTVDetails, getTVSeason, getTMDBLogoUrl, mapTMDBContent } from "@/lib/tmdb"
import { VideoPlayer } from "@/components/video-player"
import { ContentSection } from "@/components/content-section"
import { EpisodeCarousel } from "@/components/episode-carousel"
import { SeasonPicker } from "@/components/season-picker"
import { Play, Star, ArrowLeft } from "lucide-react"
import { MyListButton } from "@/components/my-list-button"
import { ShareButton } from "@/components/share-button"
import Link from "next/link"
import { getTVPlayerSources } from "@/lib/player-sources"
import { CommentsSection } from "@/components/comments-section"
import { ExpandableDescription } from "@/components/expandable-description"
import { HeroBackdropStage } from "@/components/hero-backdrop"
import { PageEdgeBlur } from "@/components/page-edge-blur"
import { getReleaseStatus } from "@/lib/release-status"
import { UnreleasedBadge, UnreleasedPlayerCard } from "@/components/unreleased-notice"

export default async function AnimeDetailsPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams?: { season?: string; episode?: string }
}) {
  const data = await getTVDetails(params.id)
  const anime = mapTMDBContent(data, "anime")
  const titleLogo = getTMDBLogoUrl(data.images)
  const seasons = (data.seasons || []).filter((season: any) => season.season_number > 0)
  const activeSeason = Math.max(1, Number(searchParams?.season) || 1)
  const seasonData = await getTVSeason(params.id, activeSeason)
  const episodes = seasonData.episodes || []
  const activeEpisode = Math.max(1, Number(searchParams?.episode) || 1)
  const cast = (data.credits?.cast || []).slice(0, 10)
  const similarAnime = (data.similar?.results || []).slice(0, 12).map((item: any) => mapTMDBContent(item, "anime"))
  const videos = (data.videos?.results || []).filter((video: any) => video.site === "YouTube" && ["Trailer", "Teaser"].includes(video.type)).slice(0, 6)
  const playerSources = getTVPlayerSources(params.id, activeSeason, activeEpisode)
  const playerUrl = playerSources[0].url
  const releaseStatus = getReleaseStatus({
    releaseDate: data.first_air_date,
    status: data.status,
    hasEpisodes: episodes.length > 0,
  })

  return (
    <div className="min-h-screen text-white">
      {/* Cinematic Hero */}
      <section className="relative min-h-[88svh] w-full sm:min-h-[90svh] lg:min-h-[92svh]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[88svh] min-h-[640px] sm:h-[90svh] lg:h-[92svh]">
          <HeroBackdropStage
            slides={[anime]}
            activeIndex={0}
            activeContent={anime}
            sideGradientClass="bg-[linear-gradient(to_right,rgba(0,0,0,0.72)_0%,rgba(0,0,0,0.38)_36%,rgba(0,0,0,0.08)_65%,transparent_100%)]"
          />
        </div>

        <div className="relative z-30 w-full px-5 pb-10 pt-[max(7rem,26svh)] sm:px-8 sm:pt-[30svh] md:px-12 md:pb-14 md:pt-[34svh] lg:px-16">
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              {anime.genres[0] && <p className="font-medium text-gray-200">{anime.genres[0]}</p>}
              <h1 className="flex min-h-16 max-w-3xl items-center text-4xl font-black leading-[0.95] tracking-tight sm:min-h-20 sm:text-5xl md:min-h-24 md:text-7xl">
                {titleLogo ? (
                  <img src={titleLogo} alt={anime.title} className="max-h-24 max-w-full object-contain object-left" />
                ) : (
                  anime.title
                )}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-gray-200">
                <span>{anime.releaseDate}</span>
                <span className="text-gray-500">•</span>
                <span className="rounded border border-white/30 px-2 py-0.5 text-xs">TV-14</span>
                <span className="text-gray-500">•</span>
                <span className="flex items-center gap-1 text-yellow-400">
                  <Star className="h-4 w-4 fill-current" />
                  {anime.rating}
                </span>
                <span className="text-gray-500">•</span>
                <span>{data.number_of_seasons || 1} Seasons</span>
              </div>
              <ExpandableDescription
                text={anime.description || "No synopsis is available for this anime."}
                className="max-w-2xl text-sm leading-6 text-gray-300 sm:text-base"
              />
              {releaseStatus.isUnreleased && (
                <UnreleasedBadge releaseDateLabel={releaseStatus.releaseDateLabel} />
              )}
              <div className="flex items-center gap-3 pt-1">
                <a
                  href="#player"
                  className="flex h-12 items-center gap-2 rounded-full bg-white px-7 text-base font-bold text-black transition hover:bg-primary hover:text-white"
                >
                  <Play className="h-5 w-5 fill-current" /> Play
                </a>
                <MyListButton
                  tmdbId={params.id}
                  type="anime"
                  title={anime.title}
                  description={anime.description}
                  releaseDate={anime.releaseDate}
                  rating={Number(anime.rating)}
                  backdropUrl={anime.backdropUrl}
                  posterUrl={anime.posterUrl}
                />
                <ShareButton title={anime.title} />
              </div>
            </div>

            {/* Sidebar Details */}
            <div className="hidden w-full max-w-[320px] justify-self-end rounded-2xl border border-white/10 bg-black/55 p-5 backdrop-blur-md lg:mt-8 lg:block xl:w-[320px]">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-gray-400">Details</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-white/5 pb-3">
                  <dt className="text-gray-500">Status</dt>
                  <dd>{data.status || "Unknown"}</dd>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-3">
                  <dt className="text-gray-500">Language</dt>
                  <dd>{data.original_language?.toUpperCase() || "JA"}</dd>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-3">
                  <dt className="text-gray-500">First Air Date</dt>
                  <dd>{data.first_air_date || "—"}</dd>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-3">
                  <dt className="text-gray-500">Seasons</dt>
                  <dd>{data.number_of_seasons || 1}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Episodes</dt>
                  <dd>{data.number_of_episodes || episodes.length}</dd>
                </div>
              </dl>
              {data.networks?.length ? (
                <div className="mt-4 text-right text-xl font-black text-white/80">
                  {data.networks[0].name.toUpperCase()}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="relative z-10 w-full px-5 sm:px-8 md:px-12 lg:px-16">
        <PageEdgeBlur />
        {/* Episodes Section */}
        <section id="episodes" className="scroll-mt-28 py-10">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <span className="h-6 w-1.5 rounded-full bg-primary" />
              Episodes
            </h2>

            {/* Clean Dropdown Season Picker (no more messy 23 buttons!) */}
            {seasons.length > 0 && (
              <SeasonPicker
                seriesId={params.id}
                activeSeason={activeSeason}
                seasons={seasons}
                basePath="/anime"
              />
            )}
          </div>

          <EpisodeCarousel>
            {episodes.map((episode: any) => (
              <div
                key={episode.id}
                className="group w-[260px] shrink-0 sm:w-[310px]"
              >
                <a
                  href={`?season=${activeSeason}&episode=${episode.episode_number}#player`}
                  className="block"
                >
                  <div
                    className={`relative aspect-video overflow-hidden rounded-xl border bg-zinc-900 transition ${
                      activeEpisode === episode.episode_number
                        ? "border-primary"
                        : "border-transparent group-hover:border-white/30"
                    }`}
                  >
                    <img
                      src={
                        episode.still_path
                          ? `https://image.tmdb.org/t/p/w300${episode.still_path}`
                          : anime.backdropUrl
                      }
                      alt=""
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                    <span className="absolute left-3 top-3 rounded bg-black/65 px-2 py-1 text-xs font-bold">
                      E{episode.episode_number}
                    </span>
                    {episode.runtime ? (
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-1 text-xs font-bold">
                        {episode.runtime}m
                      </span>
                    ) : null}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-lg">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-3 line-clamp-1 text-sm font-bold group-hover:text-primary">
                    {episode.name || `Episode ${episode.episode_number}`}
                  </h3>
                </a>
                <ExpandableDescription
                  text={episode.overview || "Episode details are unavailable."}
                  className="mt-1 text-xs leading-5 text-gray-500"
                />
              </div>
            ))}
          </EpisodeCarousel>
        </section>

        {/* Video Player */}
        <section id="player" className="scroll-mt-28 py-10">
          <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
            <span className="h-6 w-1.5 rounded-full bg-primary" />
            Watch {anime.title} (S{activeSeason}:E{activeEpisode})
          </h2>
          {releaseStatus.isUnreleased ? (
            <UnreleasedPlayerCard
              title={anime.title}
              releaseDateLabel={releaseStatus.releaseDateLabel}
              hasTrailers={videos.length > 0}
            />
          ) : (
            <VideoPlayer
              title={`${anime.title} - S${activeSeason}:E${activeEpisode}`}
              embedUrl={playerUrl}
              sources={playerSources}
              history={{
                tmdbId: params.id,
                type: "anime",
                title: anime.title,
                description: anime.description,
                releaseDate: anime.releaseDate,
                rating: Number(anime.rating),
                backdropUrl: anime.backdropUrl,
                posterUrl: anime.posterUrl,
                season: activeSeason,
                episode: activeEpisode,
              }}
            />
          )}
        </section>

        {/* Cast Section */}
        {cast.length > 0 && (
          <section className="py-6">
            <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <span className="h-6 w-1.5 rounded-full bg-primary" />
              Characters & Cast
            </h2>
            <EpisodeCarousel>
              {cast.map((person: any) => (
                <div key={person.id} className="w-[112px] shrink-0 text-center sm:w-[128px]">
                  <div className="mx-auto h-[112px] w-[112px] overflow-hidden rounded-full bg-zinc-900 sm:h-[128px] sm:w-[128px]">
                    {person.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${person.profile_path}`}
                        alt={person.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-4xl font-bold text-gray-500">
                        {person.name?.charAt(0) || "?"}
                      </div>
                    )}
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-white">{person.name}</p>
                  <p className="mt-1 truncate text-xs text-gray-500">{person.character}</p>
                </div>
              ))}
            </EpisodeCarousel>
          </section>
        )}

        {/* Trailers Section */}
        {videos.length > 0 && (
          <section id="trailers" className="scroll-mt-28 py-6">
            <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <span className="h-6 w-1.5 rounded-full bg-primary" />
              Trailers & Teasers
            </h2>
            <EpisodeCarousel>
              {videos.map((video: any) => (
                <a
                  key={video.id}
                  href={`https://www.youtube.com/watch?v=${video.key}`}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative aspect-video w-[280px] shrink-0 overflow-hidden rounded-xl sm:w-[330px]"
                >
                  <img
                    src={`https://img.youtube.com/vi/${video.key}/hqdefault.jpg`}
                    alt={video.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
                  <div className="absolute bottom-4 left-4">
                    <p className="text-sm font-bold text-white">{video.name}</p>
                    <p className="text-xs text-gray-300">{video.type}</p>
                  </div>
                </a>
              ))}
            </EpisodeCarousel>
          </section>
        )}
      </div>

      <CommentsSection tmdbId={params.id} contentType="anime" />

      {/* Similar Anime */}
      {similarAnime.length > 0 && (
        <ContentSection title="Similar Anime" items={similarAnime} />
      )}
    </div>
  )
}
