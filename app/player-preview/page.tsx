"use client";

import * as React from "react";
import { OrangePlayer } from "@/components/player/orange-player";
import {
  MOCK_MOVIE_DATA,
  MOCK_SERIES_DATA,
  type LiveMediaQuery,
  type PlayerMediaMetadata,
} from "@/components/player/player-types";

export default function PlayerPreviewPage() {
  const [playbackMode, setPlaybackMode] = React.useState<"live" | "mock">("live");
  const [mediaType, setMediaType] = React.useState<"movie" | "tv">("movie");
  const [tmdbInput, setTmdbInput] = React.useState("550");
  const [seasonInput, setSeasonInput] = React.useState("1");
  const [episodeInput, setEpisodeInput] = React.useState("1");

  const [activeLiveQuery, setActiveLiveQuery] = React.useState<LiveMediaQuery>({
    type: "movie",
    tmdbId: "550",
  });
  const [liveMetadata, setLiveMetadata] =
    React.useState<PlayerMediaMetadata | null>(null);

  // Fetch real TMDB metadata whenever activeLiveQuery changes in live mode
  React.useEffect(() => {
    if (playbackMode !== "live") return;
    const controller = new AbortController();

    const params = new URLSearchParams({
      type: activeLiveQuery.type,
      tmdbId: activeLiveQuery.tmdbId,
    });
    if (activeLiveQuery.type === "tv") {
      params.set("season", String(activeLiveQuery.season ?? 1));
      params.set("episode", String(activeLiveQuery.episode ?? 1));
    }

    fetch(`/api/player/metadata?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        const baseFallback =
          activeLiveQuery.type === "tv" ? MOCK_SERIES_DATA : MOCK_MOVIE_DATA;
        setLiveMetadata({
          mediaType: activeLiveQuery.type === "tv" ? "series" : "movie",
          title: data.title || baseFallback.title,
          overview: data.overview || undefined,
          releaseYear: data.releaseYear || undefined,
          rating: typeof data.rating === "number" ? data.rating : undefined,
          logoUrl: data.logoUrl || undefined,
          backdropUrl: data.backdropUrl || baseFallback.backdropUrl,
          seasonNumber: data.seasonNumber ?? activeLiveQuery.season,
          episodeNumber: data.episodeNumber ?? activeLiveQuery.episode,
          episodeTitle: data.episodeTitle || undefined,
          durationSeconds: data.durationSeconds || baseFallback.durationSeconds,
          seasons: activeLiveQuery.type === "tv" ? MOCK_SERIES_DATA.seasons : undefined,
        });
      })
      .catch(() => {});

    return () => controller.abort();
  }, [playbackMode, activeLiveQuery]);

  const handleLoadLive = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = tmdbInput.trim();
    if (!/^\d{1,12}$/.test(cleanedId)) return;
    setActiveLiveQuery({
      type: mediaType,
      tmdbId: cleanedId,
      season: mediaType === "tv" ? Math.max(1, Number(seasonInput) || 1) : undefined,
      episode: mediaType === "tv" ? Math.max(1, Number(episodeInput) || 1) : undefined,
    });
  };

  const handleMediaTypeChange = (nextType: "movie" | "tv") => {
    setMediaType(nextType);
    const defaultId = nextType === "movie" ? "550" : "1399";
    setTmdbInput(defaultId);
    setActiveLiveQuery({
      type: nextType,
      tmdbId: defaultId,
      season: nextType === "tv" ? 1 : undefined,
      episode: nextType === "tv" ? 1 : undefined,
    });
  };

  const metadata: PlayerMediaMetadata =
    playbackMode === "live"
      ? liveMetadata ?? {
          ...(mediaType === "movie" ? MOCK_MOVIE_DATA : MOCK_SERIES_DATA),
          title: mediaType === "movie" ? "Loading Movie..." : "Loading Series...",
          logoText: undefined,
        }
      : mediaType === "movie"
        ? MOCK_MOVIE_DATA
        : MOCK_SERIES_DATA;

  return (
    <div className="min-h-screen bg-[#050505] px-4 pb-16 pt-28 text-white sm:px-8 md:px-12">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              Custom Player Preview (Phase 5)
            </h1>
            <p className="text-xs text-white/55">
              {playbackMode === "live"
                ? "Live HLS playback, TMDB metadata, and external subtitle integration."
                : "Mock UI playback mode."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => setPlaybackMode("live")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  playbackMode === "live"
                    ? "bg-white text-black"
                    : "text-white/70 hover:text-white"
                }`}
              >
                Live HLS
              </button>
              <button
                type="button"
                onClick={() => setPlaybackMode("mock")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  playbackMode === "mock"
                    ? "bg-white text-black"
                    : "text-white/70 hover:text-white"
                }`}
              >
                Mock UI
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-white/10 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => handleMediaTypeChange("movie")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mediaType === "movie"
                    ? "bg-white text-black"
                    : "text-white/70 hover:text-white"
                }`}
              >
                Movie
              </button>
              <button
                type="button"
                onClick={() => handleMediaTypeChange("tv")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mediaType === "tv"
                    ? "bg-white text-black"
                    : "text-white/70 hover:text-white"
                }`}
              >
                TV Series
              </button>
            </div>
          </div>
        </div>

        {playbackMode === "live" && (
          <form
            onSubmit={handleLoadLive}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 p-3 text-xs"
          >
            <label className="flex items-center gap-2 text-white/70">
              <span>TMDB ID</span>
              <input
                type="text"
                value={tmdbInput}
                onChange={(e) => setTmdbInput(e.target.value)}
                placeholder="550"
                className="w-28 rounded-md border border-white/15 bg-black px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
              />
            </label>

            {mediaType === "tv" && (
              <>
                <label className="flex items-center gap-2 text-white/70">
                  <span>Season</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={seasonInput}
                    onChange={(e) => setSeasonInput(e.target.value)}
                    className="w-16 rounded-md border border-white/15 bg-black px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 text-white/70">
                  <span>Episode</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={episodeInput}
                    onChange={(e) => setEpisodeInput(e.target.value)}
                    className="w-16 rounded-md border border-white/15 bg-black px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </label>
              </>
            )}

            <button
              type="submit"
              className="rounded-md bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-white/90"
            >
              Load Stream
            </button>
          </form>
        )}

        <OrangePlayer
          metadata={metadata}
          liveQuery={playbackMode === "live" ? activeLiveQuery : undefined}
        />
      </div>
    </div>
  );
}
