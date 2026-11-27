import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mapTmdbSeasonEpisodes } from "@/lib/player/utils/episodes";
import { logPlayerWarning } from "@/lib/player/utils/errors";
import { getTVDetails, getTVSeason } from "@/lib/tmdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SeasonQuerySchema = z.object({
  tmdbId: z.string().regex(/^\d+$/, "Invalid tmdbId"),
  season: z.coerce.number().int().min(1).max(100).default(1),
  includeSeasons: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = SeasonQuerySchema.safeParse({
    tmdbId: searchParams.get("tmdbId") ?? "",
    season: searchParams.get("season") ?? "1",
    includeSeasons: searchParams.get("includeSeasons") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid query" },
      { status: 400 }
    );
  }

  const { tmdbId, season, includeSeasons } = parsed.data;

  try {
    const [seasonData, tvDetails] = await Promise.all([
      getTVSeason(tmdbId, season),
      includeSeasons ? getTVDetails(tmdbId).catch(() => null) : Promise.resolve(null),
    ]);

    const episodes = mapTmdbSeasonEpisodes(
      season,
      Array.isArray(seasonData?.episodes) ? seasonData.episodes : []
    );

    const availableSeasons = Array.isArray(tvDetails?.seasons)
      ? (tvDetails.seasons as Array<{ season_number?: number; name?: string; episode_count?: number }>)
          .filter((s) => typeof s.season_number === "number" && s.season_number > 0)
          .map((s) => ({
            seasonNumber: s.season_number as number,
            label: s.name?.trim() || `Season ${s.season_number}`,
            episodeCount: typeof s.episode_count === "number" ? s.episode_count : 0,
          }))
          .sort((a, b) => a.seasonNumber - b.seasonNumber)
      : undefined;

    return NextResponse.json(
      {
        available: true,
        tmdbId,
        seasonNumber: season,
        label: seasonData?.name?.trim() || `Season ${season}`,
        episodes,
        availableSeasons,
      },
      { status: 200, headers: { "Cache-Control": "public, max-age=300" } }
    );
  } catch (err) {
    logPlayerWarning("api:season", err);
    return NextResponse.json(
      {
        available: false,
        tmdbId,
        seasonNumber: season,
        label: `Season ${season}`,
        episodes: [],
      },
      { status: 200 }
    );
  }
}
