import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { parseMediaQuery } from "@/lib/player/security/url-validator";
import { logPlayerWarning } from "@/lib/player/utils/errors";
import {
  getMovieDetails,
  getTMDBImageUrl,
  getTMDBLogoUrl,
  getTVDetails,
  getTVSeason,
} from "@/lib/tmdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  let query;
  try {
    query = parseMediaQuery(new URL(request.url).searchParams);
  } catch (err) {
    const message =
      err instanceof ZodError ? err.issues[0]?.message ?? "Invalid query" : "Invalid query";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    if (query.type === "movie") {
      const data = await getMovieDetails(query.tmdbId);
      const releaseDate = typeof data.release_date === "string" ? data.release_date : "";
      return NextResponse.json(
        {
          available: true,
          mediaType: "movie" as const,
          title: data.title || data.original_title || "Untitled Movie",
          overview: data.overview || "",
          releaseDate,
          releaseYear: releaseDate ? releaseDate.slice(0, 4) : undefined,
          rating: typeof data.vote_average === "number" ? Number(data.vote_average.toFixed(1)) : undefined,
          durationSeconds: typeof data.runtime === "number" && data.runtime > 0 ? data.runtime * 60 : undefined,
          logoUrl: getTMDBLogoUrl(data.images) ?? undefined,
          backdropUrl: data.backdrop_path
            ? getTMDBImageUrl(data.backdrop_path, "original")
            : undefined,
        },
        { status: 200, headers: { "Cache-Control": "public, max-age=300" } }
      );
    }

    const seasonNumber = query.season ?? 1;
    const episodeNumber = query.episode ?? 1;
    const [data, seasonData] = await Promise.all([
      getTVDetails(query.tmdbId),
      getTVSeason(query.tmdbId, seasonNumber).catch(() => null),
    ]);

    const episodes = Array.isArray(seasonData?.episodes) ? seasonData.episodes : [];
    const currentEpisode = episodes.find(
      (ep: { episode_number?: number }) => ep.episode_number === episodeNumber
    );
    const releaseDate =
      typeof data.first_air_date === "string" ? data.first_air_date : "";

    return NextResponse.json(
      {
        available: true,
        mediaType: "series" as const,
        title: data.name || data.original_name || "Untitled Series",
        overview: currentEpisode?.overview || data.overview || "",
        releaseDate,
        releaseYear: releaseDate ? releaseDate.slice(0, 4) : undefined,
        rating: typeof data.vote_average === "number" ? Number(data.vote_average.toFixed(1)) : undefined,
        seasonNumber,
        episodeNumber,
        episodeTitle: currentEpisode?.name || undefined,
        durationSeconds:
          typeof currentEpisode?.runtime === "number" && currentEpisode.runtime > 0
            ? currentEpisode.runtime * 60
            : undefined,
        logoUrl: getTMDBLogoUrl(data.images) ?? undefined,
        backdropUrl: data.backdrop_path
          ? getTMDBImageUrl(data.backdrop_path, "original")
          : undefined,
      },
      { status: 200, headers: { "Cache-Control": "public, max-age=300" } }
    );
  } catch (err) {
    logPlayerWarning("api:metadata", err);
    return NextResponse.json(
      {
        available: false,
        mediaType: query.type === "tv" ? "series" : "movie",
        title: query.type === "tv" ? "Untitled Series" : "Untitled Movie",
        overview: "",
      },
      { status: 200 }
    );
  }
}
