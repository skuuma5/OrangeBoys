import type { AudioTrack, SubtitleTrack } from "../types";

export interface HlsEncryptionKey {
  method: string;
  url?: string;
  isDrm: boolean;
}

export interface ParsedHlsPlaylist {
  valid: boolean;
  isMaster: boolean;
  /** Highest advertised resolution height (e.g. 1080), only when declared in the playlist. */
  maxHeight?: number;
  firstVariantUrl?: string;
  firstSegmentUrl?: string;
  hasEncryption: boolean;
  encryptionMethod?: string;
  encryptionKeyUrl?: string;
  encryptionKeys: HlsEncryptionKey[];
  hasDrmEncryption: boolean;
  hevcOnly: boolean;
  audioTracks: AudioTrack[];
  subtitleTracks: SubtitleTrack[];
}

function resolvePlaylistUrl(raw: string, baseUrl: string): string | undefined {
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return undefined;
  }
}

function parseAttributes(line: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([A-Z0-9-]+)=("([^"]*)"|([^,]*))/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    attrs[match[1]] = match[3] ?? match[4] ?? "";
  }
  return attrs;
}

/**
 * Parses an HLS master or media playlist without executing any external code.
 * Never invents resolution or codec details that are absent from the manifest.
 */
export function parseHlsPlaylist(body: string, baseUrl: string): ParsedHlsPlaylist {
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0 || !lines[0].startsWith("#EXTM3U")) {
    return {
      valid: false,
      isMaster: false,
      hasEncryption: false,
      encryptionKeys: [],
      hasDrmEncryption: false,
      hevcOnly: false,
      audioTracks: [],
      subtitleTracks: [],
    };
  }

  const isMaster = lines.some((l) => l.startsWith("#EXT-X-STREAM-INF"));
  const audioTracks: AudioTrack[] = [];
  const subtitleTracks: SubtitleTrack[] = [];

  for (const line of lines) {
    if (!line.startsWith("#EXT-X-MEDIA:")) continue;
    const attrs = parseAttributes(line.slice("#EXT-X-MEDIA:".length));
    const type = attrs.TYPE?.toUpperCase();
    if (type === "AUDIO") {
      audioTracks.push({
        language: attrs.LANGUAGE || "und",
        label: attrs.NAME || attrs.LANGUAGE || "Audio",
        isDefault: attrs.DEFAULT === "YES",
      });
    } else if (type === "SUBTITLES" && attrs.URI) {
      const resolved = resolvePlaylistUrl(attrs.URI, baseUrl);
      if (resolved) {
        subtitleTracks.push({
          language: attrs.LANGUAGE || "und",
          label: attrs.NAME || attrs.LANGUAGE || "Subtitles",
          url: resolved,
          format: "vtt",
        });
      }
    }
  }

  if (isMaster) {
    let maxHeight = 0;
    let firstVariantUrl: string | undefined;
    const codecLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.startsWith("#EXT-X-STREAM-INF")) continue;

      const resMatch = /RESOLUTION=(\d+)x(\d+)/i.exec(line);
      if (resMatch) {
        const w = Number(resMatch[1]) || 0;
        const h = Number(resMatch[2]) || 0;
        maxHeight = Math.max(maxHeight, h, Math.round((w * 9) / 16));
      }

      if (/CODECS=/i.test(line)) {
        codecLines.push(line);
      }

      if (!firstVariantUrl) {
        const nextUri = lines.slice(i + 1).find((x) => !x.startsWith("#"));
        if (nextUri) firstVariantUrl = resolvePlaylistUrl(nextUri, baseUrl);
      }
    }

    const hevcOnly =
      codecLines.length > 0 &&
      codecLines.every((l) => /CODECS="[^"]*\b(hvc1|hev1)/i.test(l));

    return {
      valid: Boolean(firstVariantUrl),
      isMaster: true,
      maxHeight: maxHeight > 0 ? maxHeight : undefined,
      firstVariantUrl,
      hasEncryption: false,
      encryptionKeys: [],
      hasDrmEncryption: false,
      hevcOnly,
      audioTracks,
      subtitleTracks,
    };
  }

  let encryptionMethod: string | undefined;
  let encryptionKeyUrl: string | undefined;
  const encryptionKeys: HlsEncryptionKey[] = [];
  let hasDrmEncryption = false;

  for (const line of lines) {
    if (!line.startsWith("#EXT-X-KEY:")) continue;
    const attrs = parseAttributes(line.slice("#EXT-X-KEY:".length));
    const method = (attrs.METHOD || "").toUpperCase();
    if (method && method !== "NONE") {
      const resolvedKeyUrl = attrs.URI
        ? resolvePlaylistUrl(attrs.URI, baseUrl)
        : undefined;
      const isDrm =
        method.includes("SAMPLE-AES") ||
        Boolean(attrs.KEYFORMAT && !attrs.KEYFORMAT.includes("identity"));

      encryptionKeys.push({
        method,
        url: resolvedKeyUrl,
        isDrm,
      });

      if (!encryptionMethod) encryptionMethod = method;
      if (!encryptionKeyUrl && resolvedKeyUrl) encryptionKeyUrl = resolvedKeyUrl;
      if (isDrm) hasDrmEncryption = true;
    }
  }

  const mapLine = lines.find((l) => l.startsWith("#EXT-X-MAP:"));
  const mapUri = mapLine
    ? parseAttributes(mapLine.slice("#EXT-X-MAP:".length)).URI
    : undefined;
  const firstMediaLine = lines.find((l) => !l.startsWith("#"));
  const firstSegmentUrl = resolvePlaylistUrl(mapUri || firstMediaLine || "", baseUrl);

  return {
    valid: Boolean(firstSegmentUrl),
    isMaster: false,
    firstSegmentUrl,
    hasEncryption: encryptionKeys.length > 0,
    encryptionMethod,
    encryptionKeyUrl,
    encryptionKeys,
    hasDrmEncryption,
    hevcOnly: false,
    audioTracks,
    subtitleTracks,
  };
}
