import type { Content } from "@/types";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_API_TOKEN = process.env.TMDB_API_TOKEN;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

function isTransientNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const cause = (err as Error & { cause?: { code?: string; message?: string } }).cause;
  const code = cause?.code || (err as Error & { code?: string }).code || "";
  const msg = `${err.message} ${cause?.message ?? ""}`.toLowerCase();
  return (
    code === "UND_ERR_SOCKET" ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "EPIPE" ||
    msg.includes("other side closed") ||
    msg.includes("socket hang up") ||
    msg.includes("fetch failed")
  );
}

export async function fetchTMDB(endpoint: string, params: Record<string, string> = {}) {
  const queryParams = new URLSearchParams(params);
  if (!TMDB_API_TOKEN && TMDB_API_KEY) {
    queryParams.set("api_key", TMDB_API_KEY);
  }

  const headers: Record<string, string> = {};
  if (TMDB_API_TOKEN) {
    headers.Authorization = `Bearer ${TMDB_API_TOKEN}`;
  }

  const url = `${TMDB_BASE_URL}${endpoint}?${queryParams.toString()}`;
  const retryDelaysMs = [150, 350];

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(10_000),
        next: { revalidate: 3600 }, // Cache for 1 hour
      });

      if (response.ok) {
        return response.json();
      }

      if (response.status >= 500 && attempt < retryDelaysMs.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
        continue;
      }

      throw new Error(`TMDB API error: ${response.status} ${response.statusText}`);
    } catch (err) {
      if (isTransientNetworkError(err) && attempt < retryDelaysMs.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
        continue;
      }
      throw err;
    }
  }

  throw new Error("TMDB API error: request failed");
}

export async function getTrendingMovies() {
  const data = await fetchTMDB("/trending/movie/day");
  return data.results.map((item: any) => mapTMDBContent(item, "movie"));
}

export async function enrichSeriesSeasons(items: Content[]): Promise<Content[]> {
  return Promise.all(
    items.map(async (item) => {
      if (item.type !== "series" || (item.seasons != null && item.seasons > 0)) {
        return item;
      }
      try {
        const details = await fetchTMDB(`/tv/${item.id}`, { language: "en-US" });
        const count = Number(details?.number_of_seasons);
        return Number.isFinite(count) && count > 0
          ? { ...item, seasons: count }
          : item;
      } catch {
        return item;
      }
    })
  );
}

export async function getTrendingTV() {
  const data = await fetchTMDB("/trending/tv/day");
  return enrichSeriesSeasons(
    (data.results || []).map((item: any) => mapTMDBContent(item, "series"))
  );
}

export async function getMovieDetails(id: string) {
  return fetchTMDB(`/movie/${id}`, { append_to_response: "videos,credits,similar,watch/providers,images" });
}

export async function getMovieRecommendations(id: string) {
  const data = await fetchTMDB(`/movie/${id}/recommendations`, { language: "en-US", page: "1" });
  const results = data.results || [];
  if (results.length > 0) {
    return results.map((item: any) => mapTMDBContent(item, "movie"));
  }
  const similar = await fetchTMDB(`/movie/${id}/similar`, { language: "en-US", page: "1" });
  return (similar.results || []).map((item: any) => mapTMDBContent(item, "movie"));
}

export async function getTVRecommendations(id: string) {
  const data = await fetchTMDB(`/tv/${id}/recommendations`, { language: "en-US", page: "1" });
  const results = data.results || [];
  if (results.length > 0) {
    return enrichSeriesSeasons(results.map((item: any) => mapTMDBContent(item, "series")));
  }
  const similar = await fetchTMDB(`/tv/${id}/similar`, { language: "en-US", page: "1" });
  return enrichSeriesSeasons((similar.results || []).map((item: any) => mapTMDBContent(item, "series")));
}

export async function getTVDetails(id: string) {
  return fetchTMDB(`/tv/${id}`, { append_to_response: "videos,credits,similar,watch/providers,images" });
}

export function getTMDBLogoUrl(images: any) {
  const logos = images?.logos || [];
  const logo = logos.find((item: any) => item.iso_639_1 === "en")
    || logos.find((item: any) => item.iso_639_1 === null)
    || logos[0];
  return logo?.file_path ? `https://image.tmdb.org/t/p/w500${logo.file_path}` : null;
}

export async function getTMDBTitleLogo(type: "movie" | "tv", id: string) {
  try {
    const images = await fetchTMDB(`/${type}/${id}/images`);
    return getTMDBLogoUrl(images);
  } catch {
    return null;
  }
}

export async function getTVSeason(id: string, season: number) {
  return fetchTMDB(`/tv/${id}/season/${season}`);
}

export async function getTVEpisodeRatings(id: string) {
  const details = await getTVDetails(id);
  const seasons = (details.seasons || []).filter((season: any) => season.season_number > 0);
  return Promise.all(seasons.map(async (season: any) => {
    const data = await getTVSeason(id, season.season_number);
    return {
      seasonNumber: season.season_number,
      episodes: (data.episodes || []).map((episode: any) => ({
        episodeNumber: episode.episode_number,
        rating: Number(episode.vote_average || 0),
        voteCount: Number(episode.vote_count || 0),
      })),
    };
  }));
}

export async function searchContent(query: string) {
  return fetchTMDB("/search/multi", { query });
}

export function getTMDBImageUrl(path: string | null, size: "poster" | "backdrop" | "original" = "poster") {
  if (!path) return "https://images.unsplash.com/photo-1594908900066-3f47337549d8?q=80&w=2070&auto=format&fit=crop";

  const sizes = {
    poster: "w780",
    backdrop: "w1280",
    original: "original",
  };

  return `https://image.tmdb.org/t/p/${sizes[size]}${path}`;
}

const genreNames: Record<number, string> = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
  99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
  27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance",
  878: "Sci-Fi", 10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
  10759: "Action & Adventure", 10762: "Kids", 10763: "News", 10764: "Reality",
  10765: "Sci-Fi & Fantasy", 10766: "Soap", 10767: "Talk", 10768: "War & Politics",
};

export function mapTMDBContent(item: any, type: "movie" | "series" | "anime" = "movie") {
  const date = item.release_date || item.first_air_date || "";
  const genres = Array.isArray(item.genres)
    ? item.genres.map((genre: any) => genre.name).filter(Boolean)
    : (item.genre_ids || []).map((id: number) => genreNames[id]).filter(Boolean);

  return {
    id: String(item.id),
    title: item.title || item.name || "Untitled",
    originalTitle: item.original_title || item.original_name,
    description: item.overview || "",
    type,
    releaseDate: date ? date.slice(0, 4) : "",
    fullReleaseDate: date || undefined,
    rating: Number(Number(item.vote_average || 0).toFixed(1)),
    duration: item.runtime ? `${Math.floor(item.runtime / 60)}h ${item.runtime % 60}m` : undefined,
    genres,
    backdropUrl: getTMDBImageUrl(item.backdrop_path, "backdrop"),
    posterUrl: getTMDBImageUrl(item.poster_path, "poster"),
    hasBackdrop: Boolean(item.backdrop_path),
    hasPoster: Boolean(item.poster_path),
    status: item.status,
    seasons: item.number_of_seasons,
    episodes: item.number_of_episodes,
  };
}

export async function getPopularMovies() {
  const data = await fetchTMDB("/movie/popular", { language: "en-US", page: "1" });
  return data.results.map((item: any) => mapTMDBContent(item, "movie"));
}

export async function getPopularTV() {
  const data = await fetchTMDB("/tv/popular", { language: "en-US", page: "1" });
  return enrichSeriesSeasons(
    (data.results || []).map((item: any) => mapTMDBContent(item, "series"))
  );
}

export async function getPopularAnime() {
  const data = await fetchTMDB("/discover/tv", {
    language: "en-US",
    sort_by: "popularity.desc",
    with_genres: "16",
    with_origin_country: "JP",
    page: "1",
  });
  return data.results.map((item: any) => mapTMDBContent(item, "anime"));
}

export async function getAnimeByGenre(genreId: string) {
  const isRomance = genreId === "10749";
  const data = await fetchTMDB("/discover/tv", {
    language: "en-US",
    sort_by: "popularity.desc",
    with_genres: isRomance ? "16" : `16,${genreId}`,
    with_origin_country: "JP",
    "vote_count.gte": "50",
    ...(isRomance ? { with_keywords: "9840" } : {}),
    page: "1",
  });

  const results: Content[] = (data.results || []).map((item: any) => mapTMDBContent(item, "anime"));
  return {
    items: results.slice(0, 5),
    artwork: results
      .slice(5)
      .filter((item) => item.hasPoster)
      .map((item) => ({ id: item.id, posterUrl: item.posterUrl, hasPoster: item.hasPoster })),
  };
}

export async function getCatalogContent(
  mediaType: "movie" | "tv" | "anime",
  options: { genre?: string; sort?: string; year?: string; page?: number } = {},
) {
  const isAnime = mediaType === "anime";
  const endpoint = `/discover/${isAnime ? "tv" : mediaType}`;
  const sortMap: Record<string, string> = {
    popular: "popularity.desc",
    rating: "vote_average.desc",
    newest: isAnime ? "first_air_date.desc" : "primary_release_date.desc",
  };
  const params: Record<string, string> = {
    language: "en-US",
    sort_by: sortMap[options.sort || "popular"] || sortMap.popular,
    page: String(options.page || 1),
  };

  if (options.genre) {
    params.with_genres = options.genre;
  }

  if (options.year && /^\d{4}$/.test(options.year)) {
    if (isAnime || mediaType === "tv") {
      params.first_air_date_year = options.year;
    } else {
      params.primary_release_year = options.year;
    }
  }

  if (isAnime) {
    params.with_genres = options.genre || "16";
    params.with_origin_country = "JP";
    params["vote_count.gte"] = "50";
  }

  if (options.sort === "rating") {
    params["vote_count.gte"] = "100";
  }

  const data = await fetchTMDB(endpoint, params);
  const type = isAnime ? "anime" : mediaType === "tv" ? "series" : "movie";
  const mapped = (data.results || []).map((item: any) => mapTMDBContent(item, type));
  return type === "series" ? enrichSeriesSeasons(mapped) : mapped;
}

const genreSlugMap: Record<string, { movieGenre: string; tvGenre: string }> = {
  action: { movieGenre: "28", tvGenre: "10759" },
  scifi: { movieGenre: "878", tvGenre: "10765" },
  horror: { movieGenre: "27", tvGenre: "9648" },
  comedy: { movieGenre: "35", tvGenre: "35" },
  animation: { movieGenre: "16", tvGenre: "16" },
};

export async function getDiscoverContent(
  mediaType: "movie" | "tv" | "anime",
  category: string = "popular",
  page: number = 1,
) {
  const isAnime = mediaType === "anime";
  const targetMedia = isAnime ? "tv" : mediaType;
  const isTV = targetMedia === "tv";

  let endpoint = `/${targetMedia}/${category}`;
  const params: Record<string, string> = {
    language: "en-US",
    page: String(page),
  };

  if (category === "trending") {
    endpoint = `/trending/${targetMedia}/week`;
  } else if (category === "top10") {
    endpoint = `/trending/${targetMedia}/day`;
  } else if (category === "now_playing") {
    endpoint = isTV ? "/tv/on_the_air" : "/movie/now_playing";
  } else if (category === "upcoming") {
    const tomorrow = addDaysIso(new Date().toISOString().slice(0, 10), 1);
    endpoint = isTV ? "/discover/tv" : "/discover/movie";
    params.sort_by = "popularity.desc";
    params[isTV ? "first_air_date.gte" : "primary_release_date.gte"] = tomorrow;
  } else if (category === "top_rated" || category === "popular") {
    endpoint = `/${targetMedia}/${category}`;
  } else if (genreSlugMap[category]) {
    endpoint = `/discover/${targetMedia}`;
    params.sort_by = "popularity.desc";
    params.with_genres = isTV ? genreSlugMap[category].tvGenre : genreSlugMap[category].movieGenre;
  } else if (/^\d+$/.test(category)) {
    endpoint = `/discover/${targetMedia}`;
    params.sort_by = "popularity.desc";
    params.with_genres = category;
  }

  if (isAnime) {
    endpoint = "/discover/tv";
    params.with_genres = "16";
    params.with_origin_country = "JP";
    params["vote_count.gte"] = "50";
    params.sort_by = category === "top_rated" ? "vote_average.desc" : "popularity.desc";
  }

  const data = await fetchTMDB(endpoint, params);
  const type = mediaType === "anime" ? "anime" : mediaType === "tv" ? "series" : "movie";
  let results = (data.results || []).map((item: any) => mapTMDBContent(item, type));

  if (category === "top10") {
    results = results.slice(0, 10);
  }

  return type === "series" ? enrichSeriesSeasons(results) : results;
}

export interface WatchProviderItem {
  id: string;
  name: string;
  logoUrl: string;
}

const DEFAULT_WATCH_PROVIDERS: WatchProviderItem[] = [
  { id: "8", name: "Netflix", logoUrl: "https://image.tmdb.org/t/p/w154/rK1KljqmbvO9HQa1PBFLILWah72.png" },
  { id: "9", name: "Prime Video", logoUrl: "https://image.tmdb.org/t/p/w154/gMZdpavHmxFNnLpMHwVxfqeux2g.png" },
  { id: "337", name: "Disney+", logoUrl: "https://image.tmdb.org/t/p/w154/5eZ872CghnHFLB1j8grszbrx0dx.png" },
  { id: "350", name: "Apple TV+", logoUrl: "https://image.tmdb.org/t/p/w154/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png" },
  { id: "15", name: "Hulu", logoUrl: "https://image.tmdb.org/t/p/w154/44uAnmSqvA4yBOdbPWN8YgQHjWm.png" },
  { id: "1899", name: "HBO Max", logoUrl: "https://image.tmdb.org/t/p/w154/skypuy7SXuugIQeYg0IglmzoKaS.png" },
  { id: "531", name: "Paramount+", logoUrl: "https://image.tmdb.org/t/p/w154/h5DcR0J2EESLitnhR8xLG1QymTE.png" },
  { id: "386", name: "Peacock", logoUrl: "https://image.tmdb.org/t/p/w154/a1UIdq5BrkcAxnxcUhFsNbXnxeu.png" },
  { id: "283", name: "Crunchyroll", logoUrl: "https://image.tmdb.org/t/p/w154/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png" },
  { id: "43", name: "Starz", logoUrl: "https://image.tmdb.org/t/p/w154/h25xjouKmiSmFiiqw0aDXbxGZo7.png" },
  { id: "526", name: "AMC+", logoUrl: "https://image.tmdb.org/t/p/w154/wsCUflcmL4dCkzBUaGP8cj1cTkh.png" },
  { id: "34", name: "MGM+", logoUrl: "https://image.tmdb.org/t/p/w154/q63Uzpu7JAs566vA2G23Lk7LcID.png" },
  { id: "188", name: "YouTube Premium", logoUrl: "https://image.tmdb.org/t/p/w154/eWHpKZihdiY617s5LipWJWvN28U.png" },
  { id: "192", name: "YouTube", logoUrl: "https://image.tmdb.org/t/p/w154/5Maob4o5w8oZnNeYpCDyVFD3M7X.png" },
  { id: "73", name: "Tubi TV", logoUrl: "https://image.tmdb.org/t/p/w154/9dEuvA8wg5TSeFBZlPxSVxFdimJ.png" },
  { id: "300", name: "Pluto TV", logoUrl: "https://image.tmdb.org/t/p/w154/fN4czqaMQNLeF6sSSIjGbAWzvwK.png" },
];

export async function getWatchProviders(): Promise<WatchProviderItem[]> {
  try {
    const data = await fetchTMDB("/watch/providers/movie", {
      watch_region: "US",
      language: "en-US",
    });
    const byId = new Map<string, { provider_name?: string; logo_path?: string }>();
    for (const item of data.results || []) {
      if (item?.provider_id != null && item?.logo_path) {
        byId.set(String(item.provider_id), item);
      }
    }
    return DEFAULT_WATCH_PROVIDERS.map((fallback) => {
      const live = byId.get(fallback.id);
      return live?.logo_path
        ? {
            id: fallback.id,
            name: fallback.name,
            logoUrl: `https://image.tmdb.org/t/p/w154${live.logo_path}`,
          }
        : fallback;
    });
  } catch {
    return DEFAULT_WATCH_PROVIDERS;
  }
}

export async function getProviderContent(providerId: string, mediaType: "movie" | "tv" = "movie") {
  const data = await fetchTMDB(`/discover/${mediaType}`, {
    language: "en-US",
    sort_by: "popularity.desc",
    with_watch_providers: providerId,
    watch_region: "US",
    page: "1",
  });
  const type = mediaType === "tv" ? "series" : "movie";
  return Promise.all(
    (data.results || []).map(async (item: any) => {
      const content = mapTMDBContent(item, type);
      return {
        ...content,
        titleLogo: await getTMDBTitleLogo(mediaType, content.id),
      };
    })
  );
}

export async function getNowPlayingMovies() {
  const data = await fetchTMDB("/movie/now_playing", { language: "en-US", page: "1" });
  return (data.results || []).map((item: any) => mapTMDBContent(item, "movie"));
}

export async function getUpcomingMovies() {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysIso(today, 1);
  const data = await fetchTMDB("/discover/movie", {
    language: "en-US",
    sort_by: "popularity.desc",
    "primary_release_date.gte": tomorrow,
    page: "1",
  });
  return (data.results || [])
    .map((item: any) => mapTMDBContent(item, "movie"))
    .filter((item: any) => item.fullReleaseDate && item.fullReleaseDate > today);
}

export async function getUpcomingTV() {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysIso(today, 1);
  const data = await fetchTMDB("/discover/tv", {
    language: "en-US",
    sort_by: "popularity.desc",
    "first_air_date.gte": tomorrow,
    page: "1",
  });
  return (data.results || [])
    .map((item: any) => mapTMDBContent(item, "series"))
    .filter((item: any) => item.fullReleaseDate && item.fullReleaseDate > today);
}

export async function getUpcomingAnime() {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysIso(today, 1);
  const data = await fetchTMDB("/discover/tv", {
    language: "en-US",
    sort_by: "popularity.desc",
    with_genres: "16",
    with_origin_country: "JP",
    "first_air_date.gte": tomorrow,
    page: "1",
  });
  return (data.results || [])
    .map((item: any) => mapTMDBContent(item, "anime"))
    .filter((item: any) => item.fullReleaseDate && item.fullReleaseDate > today);
}

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function selectComingSoonItems<
  T extends { id: string; fullReleaseDate?: string; releaseDate?: string },
>(
  candidates: readonly T[],
  excludeIds: ReadonlySet<string>,
  todayIso: string = new Date().toISOString().slice(0, 10),
  limit = 20
): T[] {
  const seen = new Set<string>();
  return candidates
    .filter((item) => {
      if (excludeIds.has(item.id) || seen.has(item.id)) return false;
      const dateStr = item.fullReleaseDate;
      if (!dateStr || dateStr <= todayIso) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) =>
      (a.fullReleaseDate ?? "").localeCompare(b.fullReleaseDate ?? "")
    )
    .slice(0, limit);
}

export async function getComingSoonMovies(
  excludeIds: ReadonlySet<string> = new Set()
) {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysIso(today, 1);
  const windowEnd = addDaysIso(today, 90);
  const [page1, page2] = await Promise.all([
    fetchTMDB("/discover/movie", {
      language: "en-US",
      sort_by: "primary_release_date.asc",
      "primary_release_date.gte": tomorrow,
      "primary_release_date.lte": windowEnd,
      page: "1",
    }),
    fetchTMDB("/discover/movie", {
      language: "en-US",
      sort_by: "popularity.desc",
      "primary_release_date.gte": tomorrow,
      "primary_release_date.lte": windowEnd,
      page: "1",
    }),
  ]);
  const mapped = [...(page2.results || []), ...(page1.results || [])].map(
    (item: any) => mapTMDBContent(item, "movie")
  );
  return selectComingSoonItems(mapped, excludeIds, today);
}

export async function getComingSoonTV(
  excludeIds: ReadonlySet<string> = new Set()
) {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysIso(today, 1);
  const windowEnd = addDaysIso(today, 90);
  const [page1, page2] = await Promise.all([
    fetchTMDB("/discover/tv", {
      language: "en-US",
      sort_by: "first_air_date.asc",
      "first_air_date.gte": tomorrow,
      "first_air_date.lte": windowEnd,
      page: "1",
    }),
    fetchTMDB("/discover/tv", {
      language: "en-US",
      sort_by: "popularity.desc",
      "first_air_date.gte": tomorrow,
      "first_air_date.lte": windowEnd,
      page: "2",
    }),
  ]);
  const mapped = [...(page1.results || []), ...(page2.results || [])].map(
    (item: any) => mapTMDBContent(item, "series")
  );
  return selectComingSoonItems(mapped, excludeIds, today);
}

export async function getComingSoonAnime(
  excludeIds: ReadonlySet<string> = new Set()
) {
  const today = new Date().toISOString().slice(0, 10);
  const windowEnd = addDaysIso(today, 180);
  const [page1, page2] = await Promise.all([
    fetchTMDB("/discover/tv", {
      language: "en-US",
      sort_by: "first_air_date.asc",
      with_genres: "16",
      with_origin_country: "JP",
      "first_air_date.gte": today,
      "first_air_date.lte": windowEnd,
      page: "1",
    }),
    fetchTMDB("/discover/tv", {
      language: "en-US",
      sort_by: "popularity.desc",
      with_genres: "16",
      with_origin_country: "JP",
      "first_air_date.gte": today,
      "first_air_date.lte": windowEnd,
      page: "2",
    }),
  ]);
  const mapped = [...(page1.results || []), ...(page2.results || [])].map(
    (item: any) => mapTMDBContent(item, "anime")
  );
  return selectComingSoonItems(mapped, excludeIds, today);
}

export async function getTopRatedMovies() {
  const data = await fetchTMDB("/movie/top_rated", { language: "en-US", page: "1" });
  return (data.results || []).map((item: any) => mapTMDBContent(item, "movie"));
}

export async function getTopRatedTV() {
  const data = await fetchTMDB("/tv/top_rated", { language: "en-US", page: "1" });
  return enrichSeriesSeasons(
    (data.results || []).map((item: any) => mapTMDBContent(item, "series"))
  );
}

export async function getGenreMovies(genreId: number | string) {
  const data = await fetchTMDB("/discover/movie", {
    language: "en-US",
    sort_by: "popularity.desc",
    with_genres: String(genreId),
    page: "1",
  });
  return (data.results || []).map((item: any) => mapTMDBContent(item, "movie"));
}

export async function getYouTubeTrailerFeed(page = 1) {
  const [movieData, tvData] = await Promise.all([
    fetchTMDB("/trending/movie/week", { language: "en-US", page: String(page) }),
    fetchTMDB("/trending/tv/week", { language: "en-US", page: String(page) }),
  ]);

  const candidates = [
    ...(movieData.results || []).slice(0, 8).map((item: any) => ({ item, mediaType: "movie" as const, contentType: "movie" as const })),
    ...(tvData.results || []).slice(0, 8).map((item: any) => ({ item, mediaType: "tv" as const, contentType: "series" as const })),
  ];

  const results = await Promise.all(candidates.map(async ({ item, mediaType, contentType }) => {
    try {
      const videoData = await fetchTMDB(`/${mediaType}/${item.id}/videos`, { language: "en-US" });
      const video = (videoData.results || [])
        .filter((entry: any) => entry.site === "YouTube" && ["Trailer", "Teaser"].includes(entry.type))
        .sort((a: any, b: any) => Number(b.official) - Number(a.official))[0];
      if (!video?.key) return null;

      return {
        ...mapTMDBContent(item, contentType),
        videoKey: video.key,
        videoName: video.name,
      };
    } catch {
      return null;
    }
  }));

  return results.filter(Boolean);
}
