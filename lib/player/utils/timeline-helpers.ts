export interface SeekableRange {
  start: number;
  end: number;
}

/**
 * Clamps a requested seek timestamp against media duration and seekable ranges.
 * Allows seeking to any valid timestamp within [0, duration] (or [seekable.start, seekable.end])
 * even if that section has not been watched or buffered yet.
 * Returns null if the media has unknown/zero duration or is non-seekable.
 */
export function clampSeekTime(
  targetSeconds: number,
  durationSeconds: number,
  seekableRange?: SeekableRange | null
): number | null {
  if (!Number.isFinite(targetSeconds)) return null;

  const hasFiniteDuration =
    Number.isFinite(durationSeconds) && durationSeconds > 0;

  if (seekableRange) {
    const min = Math.max(0, seekableRange.start);
    const max =
      Number.isFinite(seekableRange.end) && seekableRange.end > min
        ? hasFiniteDuration
          ? Math.max(seekableRange.end, durationSeconds)
          : seekableRange.end
        : hasFiniteDuration
          ? durationSeconds
          : 0;
    if (max <= min) return null;
    return Math.min(max, Math.max(min, targetSeconds));
  }

  if (!hasFiniteDuration) return null;
  return Math.min(durationSeconds, Math.max(0, targetSeconds));
}

/**
 * Formats subtitle synchronization delay in milliseconds as signed seconds (e.g. "+1.25s", "-0.75s", "0.00s").
 */
export function formatDelaySeconds(delayMs: number): string {
  const sec = delayMs / 1000;
  if (Math.abs(sec) < 0.0005) return "0.00s";
  const sign = sec > 0 ? "+" : "-";
  return `${sign}${Math.abs(sec).toFixed(2)}s`;
}

export function describeDelayOffset(delayMs: number): string {
  if (Math.abs(delayMs) < 1) return "In sync (0.00s)";
  const absSec = Math.abs(delayMs / 1000).toFixed(2);
  return delayMs > 0
    ? `Delayed by ${absSec}s (subtitles appear later)`
    : `Advanced by ${absSec}s (subtitles appear earlier)`;
}
