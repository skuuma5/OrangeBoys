import type { AggregationResponse, MediaQuery } from "../types";

export class RemoteBackendError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RemoteBackendError";
    this.status = status;
  }
}

export type RemoteBackendConfig =
  | { enabled: false }
  | { enabled: true; baseUrl: string; secret: string };

export function getRemoteBackendConfig(
  env: Record<string, string | undefined> = process.env
): RemoteBackendConfig {
  const rawUrl = env.PLAYER_BACKEND_URL?.trim();
  if (!rawUrl) {
    return { enabled: false };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new RemoteBackendError(503, "Invalid player backend URL configuration");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new RemoteBackendError(503, "Unsupported player backend URL protocol");
  }

  const secret = env.PLAYER_BACKEND_SECRET?.trim();
  if (!secret) {
    throw new RemoteBackendError(503, "Player backend secret is not configured");
  }

  return {
    enabled: true,
    baseUrl: parsed.toString().replace(/\/+$/, ""),
    secret,
  };
}

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "TimeoutError" ||
    err.name === "AbortError" ||
    err.message.toLowerCase().includes("timed out")
  );
}

function isAggregationResponse(value: unknown): value is AggregationResponse {
  if (!value || typeof value !== "object") return false;
  const obj = value as Partial<AggregationResponse>;
  return (
    typeof obj.mediaKey === "string" &&
    Array.isArray(obj.sources) &&
    Array.isArray(obj.subtitles) &&
    typeof obj.providersChecked === "number" &&
    typeof obj.providersFailed === "number"
  );
}

async function fetchJsonFromBackend(
  url: string,
  secret: string,
  timeoutMs: number
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: {
        "x-player-backend-secret": secret,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (isTimeoutError(err)) {
      throw new RemoteBackendError(504, "Player backend timed out");
    }
    throw new RemoteBackendError(502, "Player backend unavailable");
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new RemoteBackendError(502, "Player backend authentication failed");
    }
    const errMsg =
      body &&
      typeof body === "object" &&
      typeof (body as { error?: unknown }).error === "string"
        ? (body as { error: string }).error
        : `Player backend returned HTTP ${res.status}`;
    const mappedStatus =
      res.status === 400 || res.status === 429 || res.status === 503
        ? res.status
        : 502;
    throw new RemoteBackendError(mappedStatus, errMsg);
  }

  return body;
}

export async function fetchSourcesFromRemoteBackend(
  query: MediaQuery,
  config: Extract<RemoteBackendConfig, { enabled: true }>,
  timeoutMs = 45_000
): Promise<AggregationResponse> {
  const params = new URLSearchParams({
    type: query.type,
    tmdbId: query.tmdbId,
  });
  if (query.type === "tv") {
    params.set("season", String(query.season ?? 1));
    params.set("episode", String(query.episode ?? 1));
  }

  const data = await fetchJsonFromBackend(
    `${config.baseUrl}/sources?${params.toString()}`,
    config.secret,
    timeoutMs
  );

  if (!isAggregationResponse(data)) {
    throw new RemoteBackendError(502, "Invalid response from player backend");
  }

  return data;
}

export async function fetchProvidersFromRemoteBackend(
  config: Extract<RemoteBackendConfig, { enabled: true }>,
  timeoutMs = 8_000
): Promise<{ providers: unknown[]; note?: string }> {
  const data = await fetchJsonFromBackend(
    `${config.baseUrl}/providers`,
    config.secret,
    timeoutMs
  );

  if (
    !data ||
    typeof data !== "object" ||
    !Array.isArray((data as { providers?: unknown }).providers)
  ) {
    throw new RemoteBackendError(502, "Invalid provider response from player backend");
  }

  return data as { providers: unknown[]; note?: string };
}
