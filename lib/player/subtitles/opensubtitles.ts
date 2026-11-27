/**
 * OpenSubtitles REST API v1 subtitle provider.
 *
 * Requires server-side `OPENSUBTITLES_API_KEY` (and optional `OPENSUBTITLES_USER_AGENT`).
 * If `OPENSUBTITLES_API_KEY` is not configured, safely returns [] without failing.
 * Never exposes API keys to the browser.
 */

import { safeRequest as defaultSafeRequest } from "../security/ssrf";
import { TtlCache } from "../utils/cache";
import { logPlayerWarning } from "../utils/errors";
import type { MediaQuery, SafeRequestFn, SubtitleTrack } from "../types";

const OPENSUBTITLES_API_BASE = "https://api.opensubtitles.com/api/v1";
const TARGET_LANGUAGES = "ar,en,fr,es,de,it,pt,tr";
const SEARCH_CACHE = new TtlCache<SubtitleTrack[]>(10 * 60 * 1000, 100);

interface OpenSubtitlesSearchResponse {
  data?: Array<{
    attributes?: {
      language?: string;
      files?: Array<{
        file_id?: number;
        file_name?: string;
      }>;
    };
  }>;
}

const LANGUAGE_LABELS: Record<string, string> = {
  ar: "العربية (Arabic)",
  en: "English",
  fr: "Français (French)",
  es: "Español (Spanish)",
  de: "Deutsch (German)",
  it: "Italiano (Italian)",
  pt: "Português (Portuguese)",
  tr: "Türkçe (Turkish)",
};

export function isOpenSubtitlesConfigured(): boolean {
  return Boolean(process.env.OPENSUBTITLES_API_KEY?.trim());
}

export async function fetchOpenSubtitles(
  query: MediaQuery,
  safeReq: SafeRequestFn = defaultSafeRequest
): Promise<SubtitleTrack[]> {
  const apiKey = process.env.OPENSUBTITLES_API_KEY?.trim();
  if (!apiKey) return [];

  const cacheKey =
    query.type === "tv"
      ? `os:tv:${query.tmdbId}:${query.season ?? 1}:${query.episode ?? 1}`
      : `os:movie:${query.tmdbId}`;

  const { value } = await SEARCH_CACHE.getOrCompute(cacheKey, async () => {
    const buildParams = (languages: string) => {
      const params = new URLSearchParams({
        tmdb_id: query.tmdbId,
        languages,
        order_by: "download_count",
        order_direction: "desc",
      });
      if (query.type === "tv") {
        params.set("type", "episode");
        params.set("season_number", String(query.season ?? 1));
        params.set("episode_number", String(query.episode ?? 1));
      } else {
        params.set("type", "movie");
      }
      return params;
    };

    const ua =
      process.env.OPENSUBTITLES_USER_AGENT?.trim() || "OrangeBoysPlayer v1.0";

    const fetchLangQuery = async (languages: string): Promise<OpenSubtitlesSearchResponse["data"]> => {
      const res = await safeReq(
        `${OPENSUBTITLES_API_BASE}/subtitles?${buildParams(languages).toString()}`,
        {
          method: "GET",
          headers: {
            "Api-Key": apiKey,
            "User-Agent": ua,
            Accept: "application/json",
          },
          timeoutMs: 6_000,
          maxBytes: 512 * 1024,
        }
      );
      if (res.status < 200 || res.status >= 300) return [];
      const parsed = res.json<OpenSubtitlesSearchResponse>();
      return parsed.data ?? [];
    };

    try {
      // Query Arabic separately in parallel so high-download English/Spanish tracks
      // never push Arabic results off page 1.
      const [arabicItems, multiItems] = await Promise.all([
        fetchLangQuery("ar").catch(() => []),
        fetchLangQuery(TARGET_LANGUAGES).catch(() => []),
      ]);

      const seenLanguages = new Set<string>();
      const tracks: SubtitleTrack[] = [];

      for (const item of [...(arabicItems ?? []), ...(multiItems ?? [])]) {
        const lang = item.attributes?.language?.toLowerCase();
        const fileId = item.attributes?.files?.[0]?.file_id;
        if (!lang || !fileId || seenLanguages.has(lang)) continue;
        seenLanguages.add(lang);

        tracks.push({
          language: lang,
          label: LANGUAGE_LABELS[lang] || lang.toUpperCase(),
          url: `/api/player/subtitle?provider=opensubtitles&fileId=${fileId}`,
          format: "vtt",
        });
      }

      return tracks;
    } catch (err) {
      logPlayerWarning("subtitles:opensubtitles", err);
      return [];
    }
  });

  return value;
}
