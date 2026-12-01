/**
 * VixSrc provider adapter.
 *
 * Extraction flow adapted from `movies/src/vixsrc.js` (MIT License,
 * Copyright (c) 2026 hvtrs), ported to TypeScript using OrangeBoys'
 * SSRF-guarded `ctx.safeRequest` client.
 */

import type {
  MediaQuery,
  PlayerProvider,
  ProviderContext,
  ProviderExtractionResult,
} from "../types";

const DEFAULT_BASE_URL = "https://vixsrc.to";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_API_BYTES = 256 * 1024;
const MAX_EMBED_HTML_BYTES = 1024 * 1024;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

export function createVixSrcProvider(baseUrl = DEFAULT_BASE_URL): PlayerProvider {
  const base = normalizeBaseUrl(baseUrl);

  return {
    id: "vixsrc",
    name: "VixSrc",
    status: "enabled",
    supportedTypes: ["movie", "tv"],
    supportsMovies: true,
    supportsTV: true,
    timeoutMs: 10_000,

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

      const path =
        query.type === "tv"
          ? `/tv/${query.tmdbId}/${query.season}/${query.episode}`
          : `/movie/${query.tmdbId}`;

      const requestHeaders = {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: `${base}${path}`,
      };

      const apiRes = await ctx.safeRequest(`${base}/api${path}`, {
        method: "GET",
        headers: requestHeaders,
        timeoutMs: 6_000,
        maxBytes: MAX_API_BYTES,
        signal: ctx.signal,
      });

      if (apiRes.status === 404) {
        return { streams: [] };
      }
      if (apiRes.status < 200 || apiRes.status >= 300) {
        throw new Error(`VixSrc API returned HTTP ${apiRes.status}`);
      }

      let embedPath: string | undefined;
      try {
        const parsed = apiRes.json<{ src?: unknown }>();
        if (typeof parsed.src === "string" && parsed.src.length > 0) {
          embedPath = parsed.src;
        }
      } catch {
        throw new Error("VixSrc API returned invalid JSON");
      }

      if (!embedPath) {
        return { streams: [] };
      }

      const embedUrl = new URL(embedPath, `${base}/`).toString();
      const embedRes = await ctx.safeRequest(embedUrl, {
        method: "GET",
        headers: requestHeaders,
        timeoutMs: 6_000,
        maxBytes: MAX_EMBED_HTML_BYTES,
        signal: ctx.signal,
      });

      if (embedRes.status === 404) {
        return { streams: [] };
      }
      if (embedRes.status < 200 || embedRes.status >= 300) {
        throw new Error(`VixSrc embed returned HTTP ${embedRes.status}`);
      }

      const html = embedRes.text();
      const token = html.match(/['"]token['"]\s*:\s*['"]([^'"]+)['"]/)?.[1];
      const expires = html.match(/['"]expires['"]\s*:\s*['"]([^'"]+)['"]/)?.[1];
      const rawPlaylistUrl = html.match(
        /masterPlaylist[\s\S]*?url\s*:\s*['"]([^'"]+)['"]/
      )?.[1];

      if (!token || !expires || !rawPlaylistUrl) {
        return { streams: [] };
      }

      const canPlayFhd = /window\.canPlayFHD\s*=\s*true/.test(html);
      const playlistUrl = new URL(rawPlaylistUrl.replace(/\\\//g, "/"), `${base}/`);
      playlistUrl.searchParams.set("token", token);
      playlistUrl.searchParams.set("expires", expires);
      if (canPlayFhd) {
        playlistUrl.searchParams.set("h", "1");
      }
      playlistUrl.searchParams.set("lang", "en");

      return {
        streams: [
          {
            providerId: "vixsrc",
            providerName: "VixSrc",
            url: playlistUrl.toString(),
            format: "hls",
            // Only report 1080p when explicitly advertised by window.canPlayFHD;
            // otherwise let validator derive resolution from #EXT-X-STREAM-INF.
            quality: canPlayFhd ? "1080p" : undefined,
          },
        ],
      };
    },
  };
}

export const vixsrcProvider: PlayerProvider = createVixSrcProvider();
