"use client";

import * as React from "react";
import { clampSeekTime, type SeekableRange } from "@/lib/player/utils/timeline-helpers";

interface PlayerTimelineProps {
  currentTime: number;
  duration: number;
  bufferedTime: number;
  seekableRange?: SeekableRange | null;
  isLiveStream?: boolean;
  onSeek: (timeSeconds: number) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onHoverTimeChange?: (hoverTimeSeconds: number | null) => void;
}

export function formatPlaybackTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "--:--";
  const safe = Math.floor(totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function PlayerTimeline({
  currentTime,
  duration,
  bufferedTime,
  seekableRange,
  isLiveStream = false,
  onSeek,
  onDragStateChange,
  onHoverTimeChange,
}: PlayerTimelineProps) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [dragTime, setDragTime] = React.useState<number | null>(null);
  const dragTimeRef = React.useRef<number | null>(null);
  const [hoverTime, setHoverTime] = React.useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = React.useState(0);

  const hasKnownDuration = Number.isFinite(duration) && duration > 0;
  const maxSeekDuration = hasKnownDuration
    ? duration
    : seekableRange && seekableRange.end > seekableRange.start
      ? seekableRange.end
      : 0;
  const canSeek =
    !isLiveStream &&
    maxSeekDuration > 0 &&
    clampSeekTime(0, maxSeekDuration, seekableRange) !== null;

  const safeDuration = Math.max(1, maxSeekDuration);
  const displayedTime = isDragging && dragTime !== null ? dragTime : currentTime;
  const progressPercent = canSeek
    ? Math.min(100, Math.max(0, (displayedTime / safeDuration) * 100))
    : isLiveStream
      ? 100
      : 0;
  const bufferedPercent = canSeek
    ? Math.min(100, Math.max(0, (bufferedTime / safeDuration) * 100))
    : 0;

  const computeTimeFromClientX = React.useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || !canSeek) {
        return { time: displayedTime, percent: progressPercent };
      }
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const rawTime = ratio * safeDuration;
      const clamped = clampSeekTime(rawTime, safeDuration, seekableRange) ?? rawTime;
      return {
        time: clamped,
        percent: (clamped / safeDuration) * 100,
      };
    },
    [canSeek, displayedTime, progressPercent, safeDuration, seekableRange]
  );

  React.useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      const { time, percent } = computeTimeFromClientX(e.clientX);
      dragTimeRef.current = time;
      setDragTime(time);
      setHoverTime(time);
      setHoverPercent(percent);
      onHoverTimeChange?.(time);
    };

    const handleUp = () => {
      const finalTime = dragTimeRef.current;
      setIsDragging(false);
      setDragTime(null);
      dragTimeRef.current = null;
      onDragStateChange?.(false);
      if (finalTime !== null && canSeek) {
        onSeek(finalTime);
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [
    isDragging,
    canSeek,
    computeTimeFromClientX,
    onSeek,
    onDragStateChange,
    onHoverTimeChange,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSeek) return;
    e.preventDefault();
    const { time, percent } = computeTimeFromClientX(e.clientX);
    dragTimeRef.current = time;
    setDragTime(time);
    setHoverTime(time);
    setHoverPercent(percent);
    setIsDragging(true);
    onDragStateChange?.(true);
    onHoverTimeChange?.(time);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSeek) return;
    const { time, percent } = computeTimeFromClientX(e.clientX);
    setHoverTime(time);
    setHoverPercent(percent);
    onHoverTimeChange?.(time);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!canSeek) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeek(Math.max(0, currentTime - 5));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeek(Math.min(safeDuration, currentTime + 5));
    }
  };

  const tooltipTime = isDragging ? dragTime : hoverTime;
  const tooltipPercent = isDragging ? progressPercent : hoverPercent;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="Seek timeline"
      aria-disabled={!canSeek}
      aria-valuemin={0}
      aria-valuemax={Math.floor(safeDuration)}
      aria-valuenow={Math.floor(displayedTime)}
      aria-valuetext={isLiveStream ? "Live" : formatPlaybackTime(displayedTime)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        if (!isDragging) {
          setHoverTime(null);
          onHoverTimeChange?.(null);
        }
      }}
      onKeyDown={handleKeyDown}
      className={`group/timeline relative flex h-6 w-full touch-none items-center select-none focus:outline-none ${
        canSeek ? "cursor-pointer" : "cursor-default opacity-75"
      }`}
    >
      {/* Hover / Drag time tooltip */}
      {canSeek && tooltipTime !== null && (
        <div
          className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded bg-zinc-900/95 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white shadow-lg border border-white/10"
          style={{ left: `${Math.min(96, Math.max(4, tooltipPercent))}%` }}
        >
          {formatPlaybackTime(tooltipTime)}
        </div>
      )}

      {/* Track */}
      <div className="relative h-1 w-full rounded-full bg-white/20 transition-all duration-150 group-hover/timeline:h-1.5">
        {/* Buffered bar */}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-white/25"
          style={{ width: `${bufferedPercent}%` }}
        />

        {/* Active orange watching progress line (#F77700) */}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[#F77700] transition-[width] duration-75"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Moving orange playback indicator */}
      {canSeek && (
        <div
          className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F77700] shadow-[0_0_10px_rgba(247,119,0,0.65)] transition-transform duration-150 ${
            isDragging
              ? "h-4 w-4 scale-110"
              : "h-3 w-3 scale-90 opacity-90 group-hover/timeline:scale-110 group-hover/timeline:opacity-100"
          }`}
          style={{ left: `${progressPercent}%` }}
        />
      )}
    </div>
  );
}
