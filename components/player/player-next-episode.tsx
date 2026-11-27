"use client";

import * as React from "react";
import { Play, X } from "lucide-react";
import type { MockEpisode } from "./player-types";

interface PlayerNextEpisodeProps {
  visible: boolean;
  nextEpisode: MockEpisode | null;
  countdownSeconds: number;
  onPlayNow: () => void;
  onCancel: () => void;
}

export function PlayerNextEpisode({
  visible,
  nextEpisode,
  countdownSeconds,
  onPlayNow,
  onCancel,
}: PlayerNextEpisodeProps) {
  if (!visible || !nextEpisode) return null;

  return (
    <div
      className="absolute inset-0 z-25 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm sm:justify-end sm:px-10"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Up next episode"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 p-4 text-white shadow-2xl">
        <div className="flex items-center justify-between text-xs text-white/60">
          <span className="font-semibold uppercase tracking-wider">
            Up Next in {countdownSeconds}s
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel autoplay"
            className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
            {nextEpisode.thumbnailUrl ? (
              <img
                src={nextEpisode.thumbnailUrl}
                alt={nextEpisode.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-white/40">
                S{String(nextEpisode.seasonNumber).padStart(2, "0")}E
                {String(nextEpisode.episodeNumber).padStart(2, "0")}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/55">
              S{String(nextEpisode.seasonNumber).padStart(2, "0")} • E
              {String(nextEpisode.episodeNumber).padStart(2, "0")}
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-white">
              {nextEpisode.title}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onPlayNow}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90 sm:text-sm"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Next Episode</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white sm:text-sm"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
