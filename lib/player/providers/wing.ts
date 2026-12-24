/**
 * Wing.st / CineJoy provider adapters (Light, Nebula, Sirius, Polaris).
 *
 * Resolves HLS playlists and multi-language VTT captions via the public
 * CineJoy / enc-dec.app flow using OrangeBoys' SSRF-guarded `ctx.safeRequest`.
 */

import { isValidPublicHttpUrl } from "../security/url-validator";
import type {
  MediaQuery,
  PlayerProvider,
  ProviderContext,
  ProviderExtractionResult,
  ProviderStatus,
  RawStreamCandidate,
  SubtitleTrack,
} from "../types";

const ENC_DEC_BASE_URL = "https://enc-dec.app/api";
const WING_API_BASE = "https://api.wing.st";
const CINEJOY_ORIGIN = "https://cinejoy.pk";
const CINEJOY_REFERER = "https://cinejoy.pk/";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_JSON_BYTES = 512 * 1024;
const MAX_ENCRYPTED_BYTES = 1024 * 1024;

interface EncCinejoyResponse {
  status?: number;
  result?: {
    data?: string;
    state?: unknown;
  };
}

interface WingCaptionDto {
  url?: string;
  language?: string;
  id?: string;
  type?: string;
}

interface WingStreamDto {
  type?: string;
  playlist?: string;
  captions?: WingCaptionDto[];
}

interface DecCinejoyResponse {
  status?: number;
  result?: {
    error?: string;
    data?: {
      stream?: WingStreamDto[];
    };
  };
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  const padded = pad === 0 ? normalized : normalized + "=".repeat(4 - pad);
  return Buffer.from(padded, "base64");
}

function encodeBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function requiresCinejoyReferer(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "lightspeed.st" || host === "www.lightspeed.st";
  } catch {
    return false;
  }
}

export interface WingProviderOptions {
  id: string;
  name: string;
  serverName: string;
  status?: ProviderStatus;
  timeoutMs?: number;
  stepTimeoutMs?: number;
  upstreamTimeoutMs?: number;
  retries?: number;
}

export function createWingProvider({
  id,
  name,
  serverName,
  status = "enabled",
  timeoutMs = 18_000,
  stepTimeoutMs = 8_000,
  upstreamTimeoutMs = 10_000,
  retries = 0,
}: WingProviderOptions): PlayerProvider {
  const runOnce = async (
    wingUrl: string,
    ctx: ProviderContext
  ): Promise<ProviderExtractionResult> => {
      // 1. Encrypt request URL via enc-dec.app
      const encRes = await ctx.safeRequest(
        `${ENC_DEC_BASE_URL}/enc-cinejoy?url=${encodeURIComponent(wingUrl)}`,
        {
          method: "GET",
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            Accept: "application/json",
          },
          timeoutMs: stepTimeoutMs,
          maxBytes: 64 * 1024,
          signal: ctx.signal,
        }
      );

      if (encRes.status < 200 || encRes.status >= 300) {
        throw new Error(`${name} encoder returned HTTP ${encRes.status}`);
      }

      const encJson = encRes.json<EncCinejoyResponse>();
      if (
        encJson.status !== 200 ||
        !encJson.result?.data ||
        encJson.result.state === undefined
      ) {
        throw new Error(`${name} encoder returned status ${encJson.status ?? "unknown"}`);
      }

      // 2. POST encrypted payload to api.wing.st/g
      const payload = decodeBase64Url(encJson.result.data);
      const wingRes = await ctx.safeRequest(`${WING_API_BASE}/g`, {
        method: "POST",
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Referer: CINEJOY_REFERER,
          Origin: CINEJOY_ORIGIN,
          "Content-Type": "application/octet-stream",
          "Content-Length": String(payload.length),
        },
        body: payload,
        timeoutMs: upstreamTimeoutMs,
        maxBytes: MAX_ENCRYPTED_BYTES,
        signal: ctx.signal,
      });

      if (wingRes.status === 404) {
        return { streams: [] };
      }
      if (wingRes.status < 200 || wingRes.status >= 300) {
        throw new Error(`${name} upstream returned HTTP ${wingRes.status}`);
      }

      // 3. Decrypt response via enc-dec.app
      const decBody = JSON.stringify({
        text: encodeBase64Url(wingRes.body),
        state: encJson.result.state,
      });
      const decRes = await ctx.safeRequest(`${ENC_DEC_BASE_URL}/dec-cinejoy`, {
        method: "POST",
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          "Content-Type": "application/json",
          "Content-Length": String(Buffer.byteLength(decBody)),
          Accept: "application/json",
        },
        body: decBody,
        timeoutMs: stepTimeoutMs,
        maxBytes: MAX_JSON_BYTES,
        signal: ctx.signal,
      });

      if (decRes.status < 200 || decRes.status >= 300) {
        throw new Error(`${name} decoder returned HTTP ${decRes.status}`);
      }

      const decJson = decRes.json<DecCinejoyResponse>();
      if (decJson.status !== 200) {
        throw new Error(`${name} decoder returned status ${decJson.status ?? "unknown"}`);
      }

      const rawStreams = decJson.result?.data?.stream ?? [];
      const streams: RawStreamCandidate[] = [];
      const allSubtitles: SubtitleTrack[] = [];

      for (const entry of rawStreams) {
        if (
          typeof entry.playlist !== "string" ||
          entry.playlist.length === 0 ||
          !isValidPublicHttpUrl(entry.playlist)
        ) {
          continue;
        }

        const captions: SubtitleTrack[] = [];
        if (Array.isArray(entry.captions)) {
          for (const cap of entry.captions) {
            if (
              typeof cap.url !== "string" ||
              cap.url.length === 0 ||
              !isValidPublicHttpUrl(cap.url)
            ) {
              continue;
            }
            const lang = (cap.id || cap.language || "unknown").trim();
            const track: SubtitleTrack = {
              language: lang,
              label: cap.language?.trim() || lang.toUpperCase(),
              url: cap.url,
              format:
                cap.type?.toLowerCase() === "srt" || cap.url.toLowerCase().includes(".srt")
                  ? "srt"
                  : "vtt",
            };
            captions.push(track);
            allSubtitles.push(track);
          }
        }

        const lower = entry.playlist.toLowerCase();
        const isHls =
          entry.type?.toLowerCase() === "hls" || lower.includes(".m3u8");
        const isMp4 =
          entry.type?.toLowerCase() === "mp4" || lower.includes(".mp4");

        const needsHeaders = requiresCinejoyReferer(entry.playlist);
        streams.push({
          providerId: id,
          providerName: name,
          url: entry.playlist,
          format: isHls ? "hls" : isMp4 ? "mp4" : "unknown",
          ...(needsHeaders
            ? {
                headers: {
                  Referer: CINEJOY_REFERER,
                  Origin: CINEJOY_ORIGIN,
                },
                requiresServerHeaders: true,
              }
            : {}),
          subtitles: captions.length > 0 ? captions : undefined,
        });
      }

      return {
        streams,
        subtitles: allSubtitles.length > 0 ? allSubtitles : undefined,
      };
  };

  return {
    id,
    name,
    status,
    supportedTypes: ["movie", "tv"],
    supportsMovies: true,
    supportsTV: true,
    timeoutMs,

    async extract(
      query: MediaQuery,
      ctx: ProviderContext
    ): Promise<ProviderExtractionResult> {
      if (!/^\d{1,12}$/.test(query.tmdbId)) {
        return { streams: [] };
      }
      if (query.type === "tv" && (query.season == null || query.episode == null)) {
        return { streams: [] };
      }

      const wingParams = new URLSearchParams({
        type: query.type === "tv" ? "series" : "movie",
        tmdb: query.tmdbId,
        server: serverName,
      });
      if (query.type === "tv") {
        wingParams.set("season", String(query.season));
        wingParams.set("episode", String(query.episode));
      }
      const wingUrl = `${WING_API_BASE}/?${wingParams.toString()}`;

      let lastErr: unknown;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          return await runOnce(wingUrl, ctx);
        } catch (err) {
          lastErr = err;
          if (ctx.signal.aborted || attempt >= retries) {
            throw err;
          }
        }
      }

      throw lastErr;
    },
  };
}

export const lightProvider = createWingProvider({
  id: "light",
  name: "Light",
  serverName: "Light",
  status: "enabled",
});

export const nebulaProvider = createWingProvider({
  id: "nebula",
  name: "Nebula",
  serverName: "Nebula",
  status: "enabled",
  timeoutMs: 25_000,
  stepTimeoutMs: 12_000,
  upstreamTimeoutMs: 12_000,
  retries: 1,
});

// Sirius returned 0 streams across tested titles; keep disabled until reliable.
export const siriusProvider = createWingProvider({
  id: "sirius",
  name: "Sirius",
  serverName: "Sirius",
  status: "disabled",
});

// Polaris segments are PNG-disguised without CORS headers; keep disabled unless unwrapped.
export const polarisProvider = createWingProvider({
  id: "polaris",
  name: "Polaris",
  serverName: "Polaris",
  status: "disabled",
});
