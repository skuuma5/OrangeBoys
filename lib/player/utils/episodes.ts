import type { MockEpisode, MockSeason } from "@/components/player/player-types";

export interface TmdbSeasonEpisodeInput {
  episode_number?: number;
  season_number?: number;
  name?: string;
  runtime?: number | null;
  still_path?: string | null;
}

export function mapTmdbSeasonEpisodes(
  seasonNumber: number,
  episodes: TmdbSeasonEpisodeInput[]
): MockEpisode[] {
  return episodes
    .filter((ep) => typeof ep.episode_number === "number" && ep.episode_number > 0)
    .map((ep) => ({
      seasonNumber:
        typeof ep.season_number === "number" && ep.season_number > 0
          ? ep.season_number
          : seasonNumber,
      episodeNumber: ep.episode_number as number,
      title: ep.name?.trim() || `Episode ${ep.episode_number}`,
      durationSeconds:
        typeof ep.runtime === "number" && ep.runtime > 0 ? ep.runtime * 60 : 2700,
      thumbnailUrl: ep.still_path
        ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
        : "",
    }))
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
}

/**
 * Finds the next episode across season boundaries.
 * Returns null when on the last episode of the last available season.
 */
export function findNextEpisodeInSeasons(
  seasons: MockSeason[] | undefined,
  currentSeason: number,
  currentEpisode: number
): MockEpisode | null {
  if (!seasons || seasons.length === 0) return null;

  const sortedSeasons = [...seasons].sort(
    (a, b) => a.seasonNumber - b.seasonNumber
  );

  for (let sIdx = 0; sIdx < sortedSeasons.length; sIdx++) {
    const season = sortedSeasons[sIdx];
    if (season.seasonNumber !== currentSeason) continue;

    const sortedEps = [...season.episodes].sort(
      (a, b) => a.episodeNumber - b.episodeNumber
    );
    const epIdx = sortedEps.findIndex((ep) => ep.episodeNumber === currentEpisode);
    if (epIdx === -1) return null;

    if (epIdx + 1 < sortedEps.length) {
      return sortedEps[epIdx + 1];
    }

    // Cross season boundary to the first episode of the next non-empty season
    for (let nextSIdx = sIdx + 1; nextSIdx < sortedSeasons.length; nextSIdx++) {
      const nextSeasonEps = [...sortedSeasons[nextSIdx].episodes].sort(
        (a, b) => a.episodeNumber - b.episodeNumber
      );
      if (nextSeasonEps.length > 0) {
        return nextSeasonEps[0];
      }
    }

    return null;
  }

  return null;
}
