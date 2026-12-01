/**
 * VidLink provider adapter.
 *
 * Resolves direct MP4/HLS streams and multi-language captions via VidLink's
 * public TMDB resolver using OrangeBoys' SSRF-guarded `ctx.safeRequest`.
 */

import { isValidPublicHttpUrl } from "../security/url-validator";
import type {
  MediaQuery,
  PlayerProvider,
  ProviderContext,
  ProviderExtractionResult,
  RawStreamCandidate,
  SubtitleTrack,
} from "../types";

const ENC_BASE_URL = "https://enc-dec.app";
const VIDLINK_BASE_URL = "https://vidlink.pro";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_JSON_BYTES = 512 * 1024;

interface VidLinkQualityEntry {
  type?: string;
  url?: string;
  codecName?: string;
  requiresProxy?: boolean;
}

interface VidLinkCaptionEntry {
  url?: string;
  language?: string;
  type?: string;
}

interface VidLinkApiResponse {
  stream?: {
    type?: string;
    playlist?: string;
    qualities?: Record<string, VidLinkQualityEntry>;
    captions?: VidLinkCaptionEntry[];
  };
}

function normalizeCaptionLanguage(rawLang?: string): {
  code: string;
  label: string;
} {
  const raw = (rawLang || "").trim();
  const lower = raw.toLowerCase();

  if (!raw) return { code: "und", label: "Subtitles" };
  if (/[\u0600-\u06FF]/.test(raw) || lower.includes("arab")) {
    return { code: "ar", label: "العربية (Arabic)" };
  }
  if (lower.startsWith("eng")) return { code: "en", label: "English" };
  if (lower.startsWith("fran") || lower === "french") {
    return { code: "fr", label: "Français (French)" };
  }
  if (lower.startsWith("espa") || lower === "spanish") {
    return { code: "es", label: "Español (Spanish)" };
  }
  if (lower.startsWith("deut") || lower === "german") {
    return { code: "de", label: "Deutsch (German)" };
  }
  if (lower.startsWith("ital")) return { code: "it", label: "Italiano (Italian)" };
  if (lower.startsWith("port")) return { code: "pt", label: "Português (Portuguese)" };
  if (lower.startsWith("türk") || lower.startsWith("turk")) {
    return { code: "tr", label: "Türkçe (Turkish)" };
  }
  if (lower.startsWith("indo")) return { code: "id", label: "Indonesian" };
  if (lower.startsWith("malay")) return { code: "ms", label: "Malay" };
  if (/[\u0400-\u04FF]/.test(raw) || lower.includes("russ")) {
    return { code: "ru", label: "Русский (Russian)" };
  }
  if (/[\u4E00-\u9FFF]/.test(raw) || lower.includes("chin")) {
    return { code: "zh", label: "中文 (Chinese)" };
  }

  return {
    code: lower.replace(/[^a-z0-9]/g, "").slice(0, 8) || "sub",
    label: raw,
  };
}

function formatQualityLabel(key: string): string | undefined {
  if (/^\d+$/.test(key)) {
    return key === "2160" ? "4K" : `${key}p`;
  }
  if (key.toLowerCase() === "4k") return "4K";
  return undefined;
}

function qualityRank(key: string, codec?: string): number {
  const num = key.toLowerCase() === "4k" ? 2160 : Number.parseInt(key, 10) || 0;
  const isHevc = codec?.toLowerCase() === "hevc";
  // Prefer 1080p/720p H.264 over huge 4K files, and H.264 over HEVC for browser compatibility.
  let score = 0;
  if (!isHevc) score += 1000;
  if (num === 1080) score += 300;
  else if (num === 720) score += 250;
  else if (num === 480) score += 150;
  else if (num === 2160) score += 120;
  else score += Math.min(100, num);
  return score;
}

export function createVidLinkProvider(
  encBase = ENC_BASE_URL,
  vidlinkBase = VIDLINK_BASE_URL
): PlayerProvider {
  const normalizedEnc = encBase.replace(/\/+$/, "");
  const normalizedVidlink = vidlinkBase.replace(/\/+$/, "");

  return {
    id: "vidlink",
    name: "VidLink",
    status: "enabled",
    supportedTypes: ["movie", "tv"],
    supportsMovies: true,
    supportsTV: true,
    timeoutMs: 9_000,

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

      const encRes = await ctx.safeRequest(
        `${normalizedEnc}/api/enc-vidlink?text=${encodeURIComponent(query.tmdbId)}`,
        {
          method: "GET",
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            Accept: "application/json",
          },
          timeoutMs: 4_500,
          maxBytes: 32 * 1024,
          signal: ctx.signal,
        }
      );

      if (encRes.status < 200 || encRes.status >= 300) {
        throw new Error(`VidLink encoder returned HTTP ${encRes.status}`);
      }

      let encodedId: string | undefined;
      try {
        const parsed = encRes.json<{ result?: unknown }>();
        if (typeof parsed.result === "string" && parsed.result.length > 0) {
          encodedId = parsed.result;
        }
      } catch {
        throw new Error("VidLink encoder returned invalid JSON");
      }

      if (!encodedId) {
        return { streams: [] };
      }

      const apiPath =
        query.type === "tv"
          ? `/api/b/tv/${encodeURIComponent(encodedId)}/${query.season}/${query.episode}?multiLang=0`
          : `/api/b/movie/${encodeURIComponent(encodedId)}?multiLang=0`;

      const apiRes = await ctx.safeRequest(`${normalizedVidlink}${apiPath}`, {
        method: "GET",
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Referer: `${normalizedVidlink}/`,
          Accept: "application/json",
        },
        timeoutMs: 6_000,
        maxBytes: MAX_JSON_BYTES,
        signal: ctx.signal,
      });

      if (apiRes.status === 404) {
        return { streams: [] };
      }
      if (apiRes.status < 200 || apiRes.status >= 300) {
        throw new Error(`VidLink API returned HTTP ${apiRes.status}`);
      }

      let data: VidLinkApiResponse;
      try {
        data = apiRes.json<VidLinkApiResponse>();
      } catch {
        throw new Error("VidLink API returned invalid JSON");
      }

      const stream = data.stream;
      if (!stream) {
        return { streams: [] };
      }

      const streams: RawStreamCandidate[] = [];

      if (
        typeof stream.playlist === "string" &&
        stream.playlist.length > 0 &&
        isValidPublicHttpUrl(stream.playlist)
      ) {
        streams.push({
          providerId: "vidlink",
          providerName: "VidLink",
          url: stream.playlist,
          format: "hls",
        });
      }

      if (stream.qualities && typeof stream.qualities === "object") {
        const rankedQualities = Object.entries(stream.qualities)
          .filter(
            ([, entry]) =>
              entry &&
              typeof entry.url === "string" &&
              entry.url.length > 0 &&
              isValidPublicHttpUrl(entry.url)
          )
          .sort(
            ([keyA, a], [keyB, b]) =>
              qualityRank(keyB, b.codecName) - qualityRank(keyA, a.codecName)
          )
          .slice(0, 2);

        for (const [key, entry] of rankedQualities) {
          const url = entry.url as string;
          const isHls = entry.type === "hls" || url.toLowerCase().includes(".m3u8");
          streams.push({
            providerId: "vidlink",
            providerName: "VidLink",
            url,
            format: isHls ? "hls" : "mp4",
            quality: formatQualityLabel(key),
            requiresServerHeaders: Boolean(entry.requiresProxy),
          });
        }
      }

      const subtitles: SubtitleTrack[] = [];
      if (Array.isArray(stream.captions)) {
        const seenCodes = new Set<string>();
        for (const cap of stream.captions) {
          if (
            !cap ||
            typeof cap.url !== "string" ||
            !isValidPublicHttpUrl(cap.url)
          ) {
            continue;
          }
          const { code, label } = normalizeCaptionLanguage(cap.language);
          if (seenCodes.has(code)) continue;
          seenCodes.add(code);
          subtitles.push({
            language: code,
            label,
            url: cap.url,
            format: cap.type === "vtt" ? "vtt" : "srt",
          });
        }
        // Keep Arabic and English near the top, cap list cleanly
        const priority = (code: string) =>
          code === "ar" ? 0 : code === "en" ? 1 : 2;
        subtitles.sort((a, b) => priority(a.language) - priority(b.language));
      }

      return {
        streams,
        subtitles: subtitles.slice(0, 10),
      };
    },
  };
}

export const vidlinkProvider: PlayerProvider = createVidLinkProvider();
