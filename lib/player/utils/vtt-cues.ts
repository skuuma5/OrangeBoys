export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":").map(Number);
  if (parts.some(Number.isNaN)) return -1;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return -1;
}

/**
 * Parses WebVTT (or SRT) cue blocks into sorted `{ start, end, text }` entries.
 */
export function parseVttCues(input: string): SubtitleCue[] {
  const lines = input.replace(/^\uFEFF/, "").split(/\r?\n/);
  const cues: SubtitleCue[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.includes("-->")) {
      const [rawStart, rawEndPart] = line.split("-->");
      const rawEnd = rawEndPart.trim().split(/\s+/)[0];
      const start = parseTimestamp(rawStart);
      const end = parseTimestamp(rawEnd);
      i++;

      const textLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== "") {
        textLines.push(lines[i].replace(/<[^>]+>/g, ""));
        i++;
      }

      if (start >= 0 && end > start && textLines.length > 0) {
        cues.push({ start, end, text: textLines.join("\n") });
      }
    } else {
      i++;
    }
  }

  return cues.sort((a, b) => a.start - b.start);
}

/**
 * Finds the subtitle cue text active at `timeSeconds`, or null during gaps.
 */
export function findCueAtTime(
  cues: readonly SubtitleCue[],
  timeSeconds: number
): string | null {
  if (cues.length === 0 || !Number.isFinite(timeSeconds)) return null;
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (timeSeconds >= cue.start && timeSeconds < cue.end) {
      return cue.text;
    }
    if (cue.start > timeSeconds) break;
  }
  return null;
}
