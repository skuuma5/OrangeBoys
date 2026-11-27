import crypto from "node:crypto";
import { mintReportToken } from "../security/report-token";
import { safeRequest } from "../security/ssrf";
import { fetchOpenSubtitles } from "../subtitles/opensubtitles";
import { TtlCache } from "../utils/cache";
import { logPlayerWarning } from "../utils/errors";
import type {
  AggregationResponse,
  MediaQuery,
  PlayerProvider,
  RawStreamCandidate,
  SafeRequestFn,
  SubtitleTrack,
  ValidatedSource,
} from "../types";
import { recordServerOutcome, shouldRunProvider } from "./health";
import { rankSources, scoreSource } from "./ranker";
import { getEnabledProvidersForType } from "./registry";
import { validateSourceCandidate } from "./validator";

// Short-lived instance-local cache to avoid stale/expired upstream URLs and duplicate requests.
const sourceCache = new TtlCache<Omit<AggregationResponse, "cached">>(3 * 60 * 1000, 100);

export function buildMediaKey(query: MediaQuery): string {
  return query.type === "tv"
    ? `tv:${query.tmdbId}:${query.season ?? 1}:${query.episode ?? 1}`
    : `movie:${query.tmdbId}`;
}

async function runWithTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fn(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

export interface AggregateOptions {
  providers?: PlayerProvider[];
  safeReq?: SafeRequestFn;
  bypassCache?: boolean;
}

export async function aggregateSources(
  query: MediaQuery,
  options?: AggregateOptions
): Promise<AggregationResponse> {
  const mediaKey = buildMediaKey(query);
  const safeReq = options?.safeReq ?? safeRequest;

  const compute = async (): Promise<Omit<AggregationResponse, "cached">> => {
    const providers =
      options?.providers ?? getEnabledProvidersForType(query.type);

    const activeProviders = providers.filter((p) => shouldRunProvider(p.id));
    let providersFailed = 0;

    const [candidateLists, externalSubtitles] = await Promise.all([
      Promise.all(
        activeProviders.map(async (provider) => {
          const startedAt = Date.now();
          try {
            const result = await runWithTimeout(
              (signal) => provider.extract(query, { safeRequest: safeReq, signal }),
              provider.timeoutMs
            );
            const latencyMs = Date.now() - startedAt;
            const outcome = result.streams.length > 0 ? "found" : "empty";
            recordServerOutcome(provider.id, outcome, latencyMs);
            return {
              streams: result.streams,
              subtitles: result.subtitles ?? [],
            };
          } catch (err) {
            providersFailed++;
            recordServerOutcome(provider.id, "failed", Date.now() - startedAt);
            logPlayerWarning(`provider:${provider.id}`, err);
            return { streams: [] as RawStreamCandidate[], subtitles: [] as SubtitleTrack[] };
          }
        })
      ),
      fetchOpenSubtitles(query, safeReq).catch(() => [] as SubtitleTrack[]),
    ]);

    const allCandidates = candidateLists.flatMap((c) => c.streams);
    const sharedSubtitles = [
      ...candidateLists.flatMap((c) => c.subtitles),
      ...externalSubtitles,
    ];

    const validated = await Promise.all(
      allCandidates.map(async (candidate, idx): Promise<ValidatedSource> => {
        const validation = await validateSourceCandidate(candidate, safeReq);
        const sourceId = crypto
          .createHash("sha256")
          .update(`${candidate.providerId}:${candidate.url}:${idx}`)
          .digest("hex")
          .slice(0, 12);

        const base: Omit<ValidatedSource, "score"> = {
          id: sourceId,
          providerId: candidate.providerId,
          providerName: candidate.providerName,
          url: candidate.url,
          format: validation.format,
          quality: validation.quality ?? candidate.quality,
          language: candidate.language,
          latencyMs: validation.latencyMs,
          playable: validation.playable,
          directPlaybackSupported: validation.directPlaybackSupported,
          validationNote: validation.note,
          subtitles: validation.subtitles,
          audioTracks: validation.audioTracks,
          reportToken: mintReportToken({
            providerId: candidate.providerId,
            sourceUrl: candidate.url,
            mediaKey,
          }),
        };

        return {
          ...base,
          score: scoreSource(base),
        };
      })
    );

    const ranked = rankSources(validated);

    return {
      mediaKey,
      sources: ranked,
      subtitles: sharedSubtitles,
      providersChecked: activeProviders.length,
      providersFailed,
    };
  };

  if (options?.bypassCache) {
    const value = await compute();
    return { ...value, cached: false };
  }

  const { value, cached } = await sourceCache.getOrCompute(mediaKey, compute, {
    shouldCache: (val) => val.sources.some((s) => s.playable),
  });

  return { ...value, cached };
}

export function clearAggregatorCacheForTest(): void {
  sourceCache.clear();
}
