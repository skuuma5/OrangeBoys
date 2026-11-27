import type { StreamFormat, ValidatedSource } from "../types";
import { getServerReliabilityScore } from "./health";

function parseQualityScore(quality?: string): number {
  if (!quality) return 0;
  const lower = quality.toLowerCase();
  if (lower.includes("4k") || lower.includes("2160")) return 40;
  if (lower.includes("1080")) return 30;
  if (lower.includes("720")) return 20;
  if (lower.includes("480")) return 10;
  if (lower.includes("360")) return 5;
  return 0;
}

function formatScore(format: StreamFormat): number {
  if (format === "hls") return 15;
  if (format === "mp4") return 10;
  return 0;
}

/**
 * Computes a deterministic score from server-observed metrics ONLY.
 * Client telemetry reports are never used here.
 */
export function scoreSource(
  source: Omit<ValidatedSource, "score">
): number {
  let score = 0;

  if (source.playable) score += 1_000;
  if (source.directPlaybackSupported) score += 200;

  score += parseQualityScore(source.quality);
  score += formatScore(source.format);

  // Server-observed provider reliability (0..1 -> 0..50)
  score += Math.round(getServerReliabilityScore(source.providerId) * 50);

  // Lower latency is better (penalty capped at 40)
  score -= Math.min(40, Math.round(source.latencyMs / 150));

  return score;
}

export function rankSources(sources: ValidatedSource[]): ValidatedSource[] {
  return [...sources].sort((a, b) => b.score - a.score || a.latencyMs - b.latencyMs);
}
