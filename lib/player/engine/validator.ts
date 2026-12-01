import { safeRequest as defaultSafeRequest } from "../security/ssrf";
import { parseHlsPlaylist, type ParsedHlsPlaylist } from "../utils/hls";
import type {
  AudioTrack,
  RawStreamCandidate,
  SafeRequestFn,
  StreamFormat,
  SubtitleTrack,
} from "../types";

export interface ValidationOutcome {
  playable: boolean;
  directPlaybackSupported: boolean;
  format: StreamFormat;
  latencyMs: number;
  quality?: string;
  subtitles: SubtitleTrack[];
  audioTracks: AudioTrack[];
  note?: string;
}

const PROBE_TIMEOUT_MS = 5_000;
const MAX_PLAYLIST_BYTES = 512 * 1024; // 512 KB cap for M3U8 text
const MAX_SEGMENT_PROBE_BYTES = 16 * 1024; // 16 KB cap — never download full media
const MAX_AES_KEY_BYTES = 1024; // AES-128 keys are 16 bytes
const MAX_KEYS_TO_VERIFY = 3;
const DEFAULT_PROBE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function withDefaultProbeHeaders(
  headers?: Record<string, string>
): Record<string, string> {
  if (!headers) return { "User-Agent": DEFAULT_PROBE_UA };
  const hasUa = Object.keys(headers).some(
    (k) => k.toLowerCase() === "user-agent"
  );
  return hasUa ? headers : { "User-Agent": DEFAULT_PROBE_UA, ...headers };
}

function detectFormat(candidate: RawStreamCandidate, contentType?: string): StreamFormat {
  if (candidate.format && candidate.format !== "unknown") return candidate.format;
  const lowerUrl = candidate.url.toLowerCase();
  const lowerCt = (contentType || "").toLowerCase();
  if (lowerUrl.includes(".m3u8") || lowerCt.includes("mpegurl")) {
    return "hls";
  }
  if (lowerUrl.includes(".mp4") || lowerCt.includes("video/mp4")) {
    return "mp4";
  }
  return "unknown";
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const val = headers[name.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

function isTextErrorBody(buf: Buffer): boolean {
  if (buf.length === 0) return true;
  const headText = buf.toString("latin1", 0, Math.min(128, buf.length));
  return /^\s*([<{\[]|<!doctype)/i.test(headText);
}

function isPrintableAsciiText(buf: Buffer): boolean {
  if (buf.length === 0) return true;
  const sample = buf.toString("latin1", 0, Math.min(128, buf.length));
  return /^[\x09\x0a\x0d\x20-\x7e]+$/.test(sample);
}

function isHtmlOrJsonContentType(ct?: string): boolean {
  if (!ct) return false;
  const lower = ct.toLowerCase();
  return (
    lower.includes("text/html") ||
    lower.includes("application/json") ||
    lower.includes("application/xml") ||
    lower.includes("text/xml")
  );
}

function sniffMediaSegment(buf: Buffer): boolean {
  if (buf.length < 4 || isTextErrorBody(buf)) return false;
  // MPEG-TS sync byte 0x47
  if (buf[0] === 0x47) return true;
  for (let i = 0; i < Math.min(512, buf.length - 376); i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47 && buf[i + 376] === 0x47) {
      return true;
    }
  }
  // fMP4 / MP4 box header
  if (
    buf.length >= 8 &&
    /^(ftyp|moof|styp|sidx|moov|free|wide|mdat)$/.test(buf.toString("latin1", 4, 8))
  ) {
    return true;
  }
  if (buf.toString("latin1", 0, 3) === "ID3") return true;
  return false;
}

async function verifyAes128Keys(
  parsed: ParsedHlsPlaylist,
  headers: Record<string, string> | undefined,
  safeReq: SafeRequestFn
): Promise<{ ok: boolean; note?: string }> {
  if (!parsed.hasEncryption) return { ok: true };
  if (parsed.hasDrmEncryption) {
    return { ok: false, note: "DRM-protected stream is unsupported" };
  }

  const keys = parsed.encryptionKeys;
  if (keys.length === 0) {
    return { ok: false, note: "Missing encryption key metadata" };
  }

  for (const key of keys) {
    if (key.isDrm || key.method !== "AES-128" || !key.url) {
      return { ok: false, note: `Unsupported encryption method: ${key.method}` };
    }
  }

  const uniqueUrls = Array.from(new Set(keys.map((k) => k.url as string)));
  if (uniqueUrls.length > MAX_KEYS_TO_VERIFY) {
    return { ok: false, note: "Too many distinct encryption keys in playlist" };
  }

  for (const keyUrl of uniqueUrls) {
    const keyRes = await safeReq(keyUrl, {
      method: "GET",
      headers,
      timeoutMs: PROBE_TIMEOUT_MS,
      maxBytes: MAX_AES_KEY_BYTES,
    });
    const keyLength = keyRes.body.length;
    const isHtml =
      isHtmlOrJsonContentType(getHeaderString(keyRes.headers, "content-type")) ||
      isTextErrorBody(keyRes.body);

    // Do not retain, log, or return raw key bytes.
    if (keyRes.status < 200 || keyRes.status >= 300 || keyLength !== 16 || isHtml) {
      return { ok: false, note: "AES-128 key verification failed" };
    }
  }

  return { ok: true };
}

/**
 * Validates a candidate stream using SSRF-guarded requests without downloading
 * entire media files. Never invents quality or resolution when unknown.
 */
export async function validateSourceCandidate(
  candidate: RawStreamCandidate,
  safeReq: SafeRequestFn = defaultSafeRequest
): Promise<ValidationOutcome> {
  const startedAt = Date.now();
  const baseSubtitles = candidate.subtitles ?? [];
  const baseAudio = candidate.audioTracks ?? [];

  const requiresServerHeaders = Boolean(
    candidate.requiresServerHeaders ||
      (candidate.headers && Object.keys(candidate.headers).length > 0)
  );

  try {
    const probeHeaders = withDefaultProbeHeaders(candidate.headers);

    if (candidate.format === "mp4") {
      const rangeRes = await safeReq(candidate.url, {
        method: "GET",
        headers: { ...probeHeaders, Range: "bytes=0-16383" },
        timeoutMs: PROBE_TIMEOUT_MS,
        maxBytes: MAX_SEGMENT_PROBE_BYTES,
      });

      const ok =
        rangeRes.status >= 200 &&
        rangeRes.status < 300 &&
        sniffMediaSegment(rangeRes.body);

      const acao = getHeaderString(rangeRes.headers, "access-control-allow-origin");
      const hasCors = acao === "*" || Boolean(acao);

      return {
        playable: ok,
        directPlaybackSupported: ok && !requiresServerHeaders && hasCors,
        format: "mp4",
        latencyMs: Date.now() - startedAt,
        quality: candidate.quality,
        subtitles: baseSubtitles,
        audioTracks: baseAudio,
        note: ok
          ? !hasCors || requiresServerHeaders
            ? "MP4 direct stream (no CORS)"
            : undefined
          : `MP4 probe failed (HTTP ${rangeRes.status})`,
      };
    }

    const firstRes = await safeReq(candidate.url, {
      method: "GET",
      headers: probeHeaders,
      timeoutMs: PROBE_TIMEOUT_MS,
      maxBytes: MAX_PLAYLIST_BYTES,
    });

    const latencyMs = Date.now() - startedAt;
    if (firstRes.status < 200 || firstRes.status >= 300) {
      return {
        playable: false,
        directPlaybackSupported: false,
        format: candidate.format ?? "unknown",
        latencyMs,
        subtitles: baseSubtitles,
        audioTracks: baseAudio,
        note: `Upstream returned HTTP ${firstRes.status}`,
      };
    }

    const contentType = getHeaderString(firstRes.headers, "content-type");
    const format = detectFormat(candidate, contentType);

    if (format === "hls") {
      const parsed = parseHlsPlaylist(firstRes.text(), firstRes.url);
      if (!parsed.valid) {
        return {
          playable: false,
          directPlaybackSupported: false,
          format: "hls",
          latencyMs,
          subtitles: baseSubtitles,
          audioTracks: baseAudio,
          note: "Invalid HLS playlist",
        };
      }
      if (parsed.hasDrmEncryption) {
        return {
          playable: false,
          directPlaybackSupported: false,
          format: "hls",
          latencyMs,
          subtitles: baseSubtitles,
          audioTracks: baseAudio,
          note: "DRM-protected stream is unsupported",
        };
      }

      let quality = candidate.quality;
      if (!quality && parsed.maxHeight) {
        quality = `${parsed.maxHeight}p`;
      }

      const subtitles = [...baseSubtitles, ...parsed.subtitleTracks];
      const audioTracks = [...baseAudio, ...parsed.audioTracks];

      let mediaParsed = parsed;
      if (parsed.isMaster && parsed.firstVariantUrl) {
        const varRes = await safeReq(parsed.firstVariantUrl, {
          method: "GET",
          headers: probeHeaders,
          timeoutMs: PROBE_TIMEOUT_MS,
          maxBytes: MAX_PLAYLIST_BYTES,
        });
        if (varRes.status < 200 || varRes.status >= 300) {
          return {
            playable: false,
            directPlaybackSupported: false,
            format: "hls",
            latencyMs: Date.now() - startedAt,
            quality,
            subtitles,
            audioTracks,
            note: `Variant playlist returned HTTP ${varRes.status}`,
          };
        }
        mediaParsed = parseHlsPlaylist(varRes.text(), varRes.url);
        if (!mediaParsed.valid) {
          return {
            playable: false,
            directPlaybackSupported: false,
            format: "hls",
            latencyMs: Date.now() - startedAt,
            quality,
            subtitles,
            audioTracks,
            note: "Invalid HLS media playlist",
          };
        }
      }

      const keyCheck = await verifyAes128Keys(mediaParsed, probeHeaders, safeReq);
      if (!keyCheck.ok) {
        return {
          playable: false,
          directPlaybackSupported: false,
          format: "hls",
          latencyMs: Date.now() - startedAt,
          quality,
          subtitles,
          audioTracks,
          note: keyCheck.note,
        };
      }

      if (mediaParsed.firstSegmentUrl) {
        const segRes = await safeReq(mediaParsed.firstSegmentUrl, {
          method: "GET",
          headers: { ...probeHeaders, Range: "bytes=0-16383" },
          timeoutMs: PROBE_TIMEOUT_MS,
          maxBytes: MAX_SEGMENT_PROBE_BYTES,
        });

        const segCt = getHeaderString(segRes.headers, "content-type");
        if (segRes.status < 200 || segRes.status >= 300) {
          return {
            playable: false,
            directPlaybackSupported: false,
            format: "hls",
            latencyMs: Date.now() - startedAt,
            quality,
            subtitles,
            audioTracks,
            note: `Segment probe returned HTTP ${segRes.status}`,
          };
        }

        // Reject actual HTML/JSON/plain-text error pages, but do NOT reject binary
        // AES-128 ciphertext solely because a CDN disguises Content-Type as text/html.
        const looksLikeTextError =
          isTextErrorBody(segRes.body) ||
          (isHtmlOrJsonContentType(segCt) && isPrintableAsciiText(segRes.body));

        if (looksLikeTextError) {
          return {
            playable: false,
            directPlaybackSupported: false,
            format: "hls",
            latencyMs: Date.now() - startedAt,
            quality,
            subtitles,
            audioTracks,
            note: "First segment returned non-media text/HTML response",
          };
        }

        if (!mediaParsed.hasEncryption && !sniffMediaSegment(segRes.body)) {
          return {
            playable: false,
            directPlaybackSupported: false,
            format: "hls",
            latencyMs: Date.now() - startedAt,
            quality,
            subtitles,
            audioTracks,
            note: "First segment did not contain valid media bytes",
          };
        }
      }

      const acao = getHeaderString(firstRes.headers, "access-control-allow-origin");
      const hasCors = acao === "*" || Boolean(acao);

      return {
        playable: true,
        directPlaybackSupported: !requiresServerHeaders && hasCors,
        format: "hls",
        latencyMs: Date.now() - startedAt,
        quality,
        subtitles,
        audioTracks,
        note:
          !hasCors || requiresServerHeaders
            ? "Direct browser playback may be blocked by CORS/Referer"
            : undefined,
      };
    }

    if (format === "mp4") {
      const rangeRes = await safeReq(candidate.url, {
        method: "GET",
        headers: { ...probeHeaders, Range: "bytes=0-16383" },
        timeoutMs: PROBE_TIMEOUT_MS,
        maxBytes: MAX_SEGMENT_PROBE_BYTES,
      });

      const ok =
        rangeRes.status >= 200 &&
        rangeRes.status < 300 &&
        sniffMediaSegment(rangeRes.body);

      const acao = getHeaderString(rangeRes.headers, "access-control-allow-origin");
      const hasCors = acao === "*" || Boolean(acao);

      return {
        playable: ok,
        directPlaybackSupported: ok && !requiresServerHeaders && hasCors,
        format: "mp4",
        latencyMs: Date.now() - startedAt,
        quality: candidate.quality,
        subtitles: baseSubtitles,
        audioTracks: baseAudio,
        note: ok
          ? !hasCors || requiresServerHeaders
            ? "MP4 direct stream (no CORS)"
            : undefined
          : "MP4 header probe failed",
      };
    }

    return {
      playable: false,
      directPlaybackSupported: false,
      format: "unknown",
      latencyMs,
      subtitles: baseSubtitles,
      audioTracks: baseAudio,
      note: "Unsupported stream format",
    };
  } catch (err) {
    return {
      playable: false,
      directPlaybackSupported: false,
      format: candidate.format ?? "unknown",
      latencyMs: Date.now() - startedAt,
      subtitles: baseSubtitles,
      audioTracks: baseAudio,
      note: err instanceof Error ? err.message : "Validation failed",
    };
  }
}
