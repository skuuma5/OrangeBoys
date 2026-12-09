export type MediaType = "movie" | "tv";

export type StreamFormat = "hls" | "mp4" | "unknown";

export type ProviderStatus = "enabled" | "disabled";

export interface MediaQuery {
  type: MediaType;
  tmdbId: string;
  season?: number;
  episode?: number;
}

export interface SubtitleTrack {
  language: string;
  label?: string;
  url: string;
  format?: "vtt" | "srt";
}

export interface AudioTrack {
  language: string;
  label: string;
  isDefault?: boolean;
}

export interface RawStreamCandidate {
  providerId: string;
  providerName: string;
  url: string;
  format?: StreamFormat;
  /** Only set when explicitly known from upstream metadata or playlist; never invent. */
  quality?: string;
  language?: string;
  /** Upstream-required headers. If non-empty, direct browser playback may fail. */
  headers?: Record<string, string>;
  requiresServerHeaders?: boolean;
  subtitles?: SubtitleTrack[];
  audioTracks?: AudioTrack[];
}

export interface ValidatedSource {
  id: string;
  providerId: string;
  providerName: string;
  url: string;
  format: StreamFormat;
  quality?: string;
  language?: string;
  latencyMs: number;
  playable: boolean;
  directPlaybackSupported: boolean;
  validationNote?: string;
  subtitles: SubtitleTrack[];
  audioTracks: AudioTrack[];
  /** Present only when PLAYER_REPORT_SECRET is configured on the server. */
  reportToken?: string;
  score: number;
}

export interface SafeRequestOptions {
  method?: "GET" | "HEAD" | "POST";
  headers?: Record<string, string>;
  body?: string | Buffer;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  signal?: AbortSignal;
}

export interface SafeResponse {
  status: number;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
  text: () => string;
  json: <T = unknown>() => T;
}

export type SafeRequestFn = (
  url: string,
  options?: SafeRequestOptions
) => Promise<SafeResponse>;

export interface ProviderContext {
  safeRequest: SafeRequestFn;
  signal: AbortSignal;
}

export interface ProviderExtractionResult {
  streams: RawStreamCandidate[];
  subtitles?: SubtitleTrack[];
}

export interface PlayerProvider {
  readonly id: string;
  readonly name: string;
  readonly status: ProviderStatus;
  readonly supportedTypes: readonly MediaType[];
  readonly supportsMovies: boolean;
  readonly supportsTV: boolean;
  readonly timeoutMs: number;
  extract(
    query: MediaQuery,
    ctx: ProviderContext
  ): Promise<ProviderExtractionResult>;
}

export type CircuitState = "closed" | "open" | "half-open";

export interface ProviderHealthSnapshot {
  providerId: string;
  name: string;
  status: ProviderStatus;
  circuitState: CircuitState;
  consecutiveFailures: number;
  successCount: number;
  emptyCount: number;
  failureCount: number;
  avgLatencyMs: number;
  lastError?: string;
  /** Health tracking is instance-local and best-effort on Vercel serverless. */
  scope: "instance-local";
}

export interface PlaybackReportPayload {
  token: string;
  outcome: "played" | "failed" | "stalled";
  ttffMs?: number;
  errorCode?: string;
}

export interface ProviderDiagnostic {
  providerId: string;
  error: string;
}

export interface AggregationResponse {
  mediaKey: string;
  sources: ValidatedSource[];
  subtitles: SubtitleTrack[];
  providersChecked: number;
  providersFailed: number;
  providerErrors?: ProviderDiagnostic[];
  cached: boolean;
}
