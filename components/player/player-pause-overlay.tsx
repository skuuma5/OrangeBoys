"use client";

import * as React from "react";
import { Star } from "lucide-react";
import type { PlayerMediaMetadata } from "./player-types";
import { ExpandableDescription } from "@/components/expandable-description";

interface PlayerPauseOverlayProps {
  visible: boolean;
  metadata: PlayerMediaMetadata;
  onResume: () => void;
}

const PAUSE_CARD_DELAY_MS = 1000;

export function PlayerPauseOverlay({
  visible,
  metadata,
  onResume,
}: PlayerPauseOverlayProps) {
  const [showCard, setShowCard] = React.useState(false);

  React.useEffect(() => {
    if (!visible) {
      setShowCard(false);
      return;
    }
    const timer = setTimeout(() => {
      setShowCard(true);
    }, PAUSE_CARD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  const isSeries = metadata.mediaType === "series";
  const episodeLabel =
    isSeries && metadata.seasonNumber != null && metadata.episodeNumber != null
      ? `S${String(metadata.seasonNumber).padStart(2, "0")} • E${String(metadata.episodeNumber).padStart(2, "0")}${
          metadata.episodeTitle ? ` — ${metadata.episodeTitle}` : ""
        }`
      : null;

  return (
    <div
      className={`absolute inset-0 z-10 hidden items-start justify-start bg-gradient-to-r from-black/85 via-black/50 to-transparent px-6 pt-10 pb-20 transition-opacity duration-500 sm:flex sm:px-12 sm:pt-14 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onClick={visible ? onResume : undefined}
      role="region"
      aria-label="Paused title overlay"
      aria-hidden={!visible}
    >
      <div
        className={`max-h-full max-w-lg space-y-2.5 overflow-y-auto pr-2 text-left transition-all duration-500 ease-out ${
          showCard
            ? "translate-y-0 rotate-0 opacity-100"
            : "translate-y-3 -rotate-1 opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {metadata.logoUrl ? (
          <img
            src={metadata.logoUrl}
            alt={metadata.title}
            className="max-h-16 max-w-[260px] object-contain object-left drop-shadow-md sm:max-h-24 sm:max-w-[340px]"
          />
        ) : (
          <h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white drop-shadow-md sm:text-4xl">
            {metadata.logoText || metadata.title}
          </h2>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/75">
          <span>{isSeries ? "TV Series" : "Movie"}</span>
          {metadata.releaseYear && (
            <>
              <span className="text-white/35">•</span>
              <span>{metadata.releaseYear}</span>
            </>
          )}
          {typeof metadata.rating === "number" && metadata.rating > 0 && (
            <>
              <span className="text-white/35">•</span>
              <span className="inline-flex items-center gap-1 text-white/90">
                <Star className="h-3.5 w-3.5 fill-current text-white/85" />
                {metadata.rating.toFixed(1)}
              </span>
            </>
          )}
        </div>

        {episodeLabel && (
          <p className="text-xs font-semibold tracking-wide text-white/90 sm:text-sm">
            {episodeLabel}
          </p>
        )}

        {metadata.overview && (
          <ExpandableDescription
            text={metadata.overview}
            className="max-w-md text-xs leading-relaxed text-white/65 sm:text-sm"
          />
        )}
      </div>
    </div>
  );
}
