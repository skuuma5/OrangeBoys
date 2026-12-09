import { NextRequest, NextResponse } from "next/server";
import { safeRequest } from "@/lib/player/security/ssrf";
import { isValidPublicHttpUrl } from "@/lib/player/security/url-validator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VIXSRC_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ALLOWED_HOSTS = new Set([
  "vixsrc.to",
  "vixsrc.me",
  "www.vixsrc.to",
  "lightspeed.st",
  "www.lightspeed.st",
]);

function getUpstreamHeaders(rawUrl: string): Record<string, string> {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    if (hostname === "lightspeed.st" || hostname === "www.lightspeed.st") {
      return {
        "User-Agent": VIXSRC_UA,
        Referer: "https://cinejoy.pk/",
        Origin: "https://cinejoy.pk",
      };
    }
  } catch {
    // Fall through to default headers
  }
  return {
    "User-Agent": VIXSRC_UA,
    Referer: "https://vixsrc.to/",
    Origin: "https://vixsrc.to",
  };
}

function isAllowedHost(rawUrl: string): boolean {
  try {
    const { hostname } = new URL(rawUrl);
    return ALLOWED_HOSTS.has(hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Rewrites all absolute and relative URLs inside an M3U8 playlist to go
 * through this proxy endpoint. Handles:
 *  - EXT-X-STREAM-INF variant URIs
 *  - EXT-X-MEDIA URIs (audio/subtitle tracks)
 *  - EXT-X-KEY URIs (AES-128 keys)
 *  - EXT-X-MAP URIs (init segments)
 *  - media segment URIs (non-# lines)
 */
function rewriteM3u8(body: string, baseUrl: string, proxyBase: string): string {
  const lines = body.split(/\r?\n/);
  const out: string[] = [];

  function proxyUrl(raw: string): string {
    // Resolve relative URLs against the playlist base
    let absolute: string;
    try {
      absolute = new URL(raw, baseUrl).toString();
    } catch {
      return raw;
    }
    if (!isAllowedHost(absolute)) return raw;
    return `${proxyBase}?url=${encodeURIComponent(absolute)}`;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Rewrite URI= attribute values in tag lines
    if (line.startsWith("#EXT-X-KEY:") ||
        line.startsWith("#EXT-X-MAP:") ||
        line.startsWith("#EXT-X-MEDIA:")) {
      const rewritten = line.replace(
        /URI="([^"]+)"/g,
        (_match, uri: string) => `URI="${proxyUrl(uri)}"`
      );
      out.push(rewritten);
      continue;
    }

    // Rewrite variant playlist URIs after EXT-X-STREAM-INF
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      out.push(line);
      i++;
      if (i < lines.length) {
        const uri = lines[i].trim();
        out.push(uri && !uri.startsWith("#") ? proxyUrl(uri) : uri);
      }
      continue;
    }

    // Rewrite bare segment/playlist URIs (non-comment, non-empty)
    if (line.trim() && !line.startsWith("#")) {
      out.push(proxyUrl(line.trim()));
      continue;
    }

    out.push(line);
  }

  return out.join("\n");
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // Security: only proxy to allowed providers; validate it's a public HTTP(S) URL
  if (!isValidPublicHttpUrl(targetUrl) || !isAllowedHost(targetUrl)) {
    return NextResponse.json({ error: "Target URL not allowed" }, { status: 403 });
  }

  try {
    const upstream = await safeRequest(targetUrl, {
      method: "GET",
      headers: getUpstreamHeaders(targetUrl),
      timeoutMs: 10_000,
      maxBytes: 10 * 1024 * 1024, // 10 MB cap
    });

    if (upstream.status < 200 || upstream.status >= 300) {
      return new NextResponse(null, { status: upstream.status });
    }

    const contentType =
      (upstream.headers["content-type"] as string | undefined) ?? "application/octet-stream";
    const isPlaylist =
      contentType.includes("mpegurl") ||
      contentType.includes("x-mpegurl") ||
      targetUrl.includes(".m3u8") ||
      (upstream.body.length < 2 * 1024 * 1024 &&
        upstream.body.toString("utf8", 0, 7) === "#EXTM3U");

    const responseHeaders: Record<string, string> = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Cache-Control": "no-store",
    };

    if (isPlaylist) {
      // Rewrite all embedded URLs to go through this proxy
      const bodyText = upstream.body.toString("utf8");
      const proxyBase =
        new URL(request.url).origin + "/api/player/proxy";
      const rewritten = rewriteM3u8(bodyText, targetUrl, proxyBase);
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          ...responseHeaders,
          "Content-Type": "application/vnd.apple.mpegurl",
        },
      });
    }

    // Binary passthrough for segments, keys, etc.
    return new NextResponse(new Uint8Array(upstream.body), {
      status: 200,
      headers: {
        ...responseHeaders,
        "Content-Type": contentType,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "*",
    },
  });
}
