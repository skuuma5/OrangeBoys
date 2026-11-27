"use client";

import * as React from "react";
import { Play, X } from "lucide-react";
import { CustomSelect } from "@/components/ui/custom-select";
import { formatPlaybackTime } from "./player-timeline";
import type { MockEpisode, MockSeason } from "./player-types";

interface PlayerEpisodesPanelProps {
  visible: boolean;
  seasons: MockSeason[];
  currentSeasonNumber: number;
  currentEpisodeNumber: number;
  onSelectEpisode: (episode: MockEpisode) => void;
  onSeasonChange?: (seasonNumber: number) => void;
  loadingSeason?: boolean;
  onClose: () => void;
}

export function PlayerEpisodesPanel({
  visible,
  seasons,
  currentSeasonNumber,
  currentEpisodeNumber,
  onSelectEpisode,
  onSeasonChange,
  loadingSeason = false,
  onClose,
}: PlayerEpisodesPanelProps) {
  const [viewedSeason, setViewedSeason] = React.useState(currentSeasonNumber);

  React.useEffect(() => {
    setViewedSeason(currentSeasonNumber);
  }, [currentSeasonNumber, visible]);

  if (!visible || seasons.length === 0) return null;

  const activeSeason =
    seasons.find((s) => s.seasonNumber === viewedSeason) ?? seasons[0];

  return (
    <div
      className="absolute bottom-16 right-3 z-30 flex max-h-[380px] w-[calc(100%-1.5rem)] max-w-[380px] flex-col overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-xl sm:right-5"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Episodes menu"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/75">
            Episodes
          </span>
          {seasons.length > 1 && (
            <CustomSelect
              ariaLabel="Select season"
              variant="compact"
              value={String(activeSeason.seasonNumber)}
              onChange={(val) => {
                const next = Number(val);
                setViewedSeason(next);
                onSeasonChange?.(next);
              }}
              options={seasons.map((s) => ({
                value: String(s.seasonNumber),
                label: s.label,
              }))}
            />
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close episodes menu"
          className="rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5 hide-scrollbar">
        {loadingSeason && activeSeason.episodes.length === 0 ? (
          <div className="flex items-center justify-center py-10 text-xs text-white/55">
            Loading episodes...
          </div>
        ) : activeSeason.episodes.length === 0 ? (
          <div className="flex items-center justify-center py-10 text-xs text-white/55">
            No episodes available for this season.
          </div>
        ) : (
          activeSeason.episodes.map((ep) => {
            const isCurrent =
              ep.seasonNumber === currentSeasonNumber &&
              ep.episodeNumber === currentEpisodeNumber;

            return (
              <button
                key={`${ep.seasonNumber}-${ep.episodeNumber}`}
                type="button"
                onClick={() => onSelectEpisode(ep)}
                className={`group flex w-full items-center gap-3 rounded-lg border p-2 text-left transition ${
                  isCurrent
                    ? "border-white/35 bg-white/12"
                    : "border-transparent bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.08]"
                }`}
              >
                <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-zinc-900">
                  {ep.thumbnailUrl ? (
                    <img
                      src={ep.thumbnailUrl}
                      alt={ep.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-white/35">
                      E{ep.episodeNumber}
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-current text-white" />
                  </div>
                </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
                    Episode {ep.episodeNumber}
                  </span>
                  <span className="text-[11px] tabular-nums text-white/45">
                    {formatPlaybackTime(ep.durationSeconds)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs font-medium text-white sm:text-sm">
                  {ep.title}
                </p>
                {isCurrent && (
                  <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wider text-white/75">
                    Playing
                  </span>
                )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
