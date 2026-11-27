/**
 * Converts SubRip (.srt) subtitle text to WebVTT (.vtt) format.
 * Preserves UTF-8 characters (including Arabic RTL text).
 */
export function convertSrtToVtt(srtInput: string): string {
  const normalized = srtInput
    .replace(/^\uFEFF/, "") // Strip UTF-8 BOM
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();

  if (!normalized) return "WEBVTT\n\n";
  if (normalized.startsWith("WEBVTT")) return `${normalized}\n`;

  // Convert SRT timestamps (HH:MM:SS,mmm --> HH:MM:SS,mmm) to VTT (HH:MM:SS.mmm)
  const converted = normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    "$1.$2 --> $3.$4"
  );

  return `WEBVTT\n\n${converted}\n`;
}
