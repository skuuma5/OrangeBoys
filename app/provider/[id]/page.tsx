import { getProviderContent, getWatchProviders } from "@/lib/tmdb"
import { ProviderCatalog } from "@/components/provider-catalog"
import { YouTubeShorts } from "@/components/youtube-shorts"
import { getYouTubeTrailerFeed } from "@/lib/tmdb"

export default async function ProviderPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams?: { name?: string }
}) {
  if (params.id === "192") {
    const trailers = await getYouTubeTrailerFeed()
    return <YouTubeShorts trailers={trailers as YouTubeTrailer[]} />
  }

  const [movies, series, providers] = await Promise.all([
    getProviderContent(params.id, "movie"),
    getProviderContent(params.id, "tv"),
    getWatchProviders(),
  ])
  const provider = providers.find((item) => item.id === params.id)

  return (
    <ProviderCatalog
      providerName={searchParams?.name || provider?.name || "Provider"}
      providerLogo={provider?.logoUrl}
      movies={movies}
      series={series}
    />
  )
}

type YouTubeTrailer = {
  id: string
  title: string
  description: string
  type: "movie" | "series"
  releaseDate: string
  rating: number
  backdropUrl: string
  posterUrl: string
  videoKey: string
  videoName: string
}
