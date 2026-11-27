export interface PlayableVideoElement {
  muted: boolean;
  play(): Promise<void>;
}

export interface AutoplayOutcome {
  started: boolean;
  mutedFallback: boolean;
}

/**
 * Attempts normal unmuted playback first. If blocked by browser autoplay policy,
 * falls back to muted playback. Never reports `started: true` if play() rejects.
 */
export async function attemptAutoplay(
  video: PlayableVideoElement
): Promise<AutoplayOutcome> {
  try {
    await video.play();
    return { started: true, mutedFallback: false };
  } catch {
    try {
      video.muted = true;
      await video.play();
      return { started: true, mutedFallback: true };
    } catch {
      return { started: false, mutedFallback: false };
    }
  }
}

export interface SeekFeedbackState {
  direction: "back" | "forward";
  totalSeconds: number;
}

/**
 * Accumulates rapid consecutive seek presses in the same direction,
 * or resets when direction changes.
 */
export function accumulateSeekFeedback(
  prev: SeekFeedbackState | null,
  deltaSeconds: number
): SeekFeedbackState {
  const direction: "back" | "forward" = deltaSeconds < 0 ? "back" : "forward";
  const absDelta = Math.abs(deltaSeconds);
  if (prev && prev.direction === direction) {
    return { direction, totalSeconds: prev.totalSeconds + absDelta };
  }
  return { direction, totalSeconds: absDelta };
}
