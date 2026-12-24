import { signSegmentToken } from "./crypto";

export function isValidM3u8Playlist(body: string): boolean {
  const trimmed = body.trimStart();
  return trimmed.startsWith("#EXTM3U");
}

function looksLikePlaylistUrl(resolvedUrl: string): boolean {
  try {
    const pathname = new URL(resolvedUrl).pathname.toLowerCase();
    return pathname.endsWith(".m3u8") || pathname.endsWith(".m3u");
  } catch {
    return false;
  }
}

export interface RewriteM3u8Options {
  channelId: string;
  providerId: string;
  segmentBasePath?: string;
}

/**
 * Rewrites master and media M3U8 playlists so all variant playlists, media tracks,
 * init maps, AES-128 keys, and segments flow through `/api/live-tv/segment`
 * with short-lived, channel/provider-bound HMAC tokens.
 */
export function rewriteXtreamM3u8(
  body: string,
  resolvedBaseUrl: string,
  opts: RewriteM3u8Options
): string {
  const segmentBase = opts.segmentBasePath ?? "/api/live-tv/segment";
  const lines = body.split(/\r?\n/);
  const out: string[] = [];

  const toProxiedUrl = (rawUri: string, forcePlaylist = false): string => {
    let absolute: string;
    try {
      absolute = new URL(rawUri, resolvedBaseUrl).toString();
    } catch {
      return rawUri;
    }

    const token = signSegmentToken({
      channelId: opts.channelId,
      providerId: opts.providerId,
      url: absolute,
    });

    const isPlaylist = forcePlaylist || looksLikePlaylistUrl(absolute);
    const params = new URLSearchParams({
      token,
      channelId: opts.channelId,
    });
    if (isPlaylist) {
      params.set("kind", "playlist");
    }
    return `${segmentBase}?${params.toString()}`;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Rewrite URI="..." inside EXT-X-KEY, EXT-X-MAP, EXT-X-MEDIA, EXT-X-I-FRAME-STREAM-INF
    if (
      trimmed.startsWith("#EXT-X-KEY:") ||
      trimmed.startsWith("#EXT-X-MAP:") ||
      trimmed.startsWith("#EXT-X-MEDIA:") ||
      trimmed.startsWith("#EXT-X-I-FRAME-STREAM-INF:")
    ) {
      const isMediaOrIframe =
        trimmed.startsWith("#EXT-X-MEDIA:") ||
        trimmed.startsWith("#EXT-X-I-FRAME-STREAM-INF:");
      const rewritten = line.replace(
        /URI="([^"]+)"/g,
        (_m, uri: string) => `URI="${toProxiedUrl(uri, isMediaOrIframe)}"`
      );
      out.push(rewritten);
      continue;
    }

    // Master playlist variant URI on the line immediately after #EXT-X-STREAM-INF
    if (trimmed.startsWith("#EXT-X-STREAM-INF:")) {
      out.push(line);
      i++;
      if (i < lines.length) {
        const nextLine = lines[i].trim();
        out.push(
          nextLine && !nextLine.startsWith("#")
            ? toProxiedUrl(nextLine, true)
            : lines[i]
        );
      }
      continue;
    }

    // Segment or nested playlist URI
    if (trimmed && !trimmed.startsWith("#")) {
      out.push(toProxiedUrl(trimmed, false));
      continue;
    }

    out.push(line);
  }

  return out.join("\n");
}
