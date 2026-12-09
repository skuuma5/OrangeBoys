import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { aggregateSources } from "@/lib/player/engine/aggregator";
import {
  RemoteBackendError,
  fetchSourcesFromRemoteBackend,
  getRemoteBackendConfig,
} from "@/lib/player/engine/remote-backend";
import {
  ConcurrencyLimitError,
  ConcurrencyLimiter,
  SlidingWindowRateLimiter,
  getClientKey,
} from "@/lib/player/security/rate-limit";
import { parseMediaQuery } from "@/lib/player/security/url-validator";
import { logPlayerWarning } from "@/lib/player/utils/errors";
import type { AggregationResponse, ValidatedSource } from "@/lib/player/types";

/** Hosts whose HLS streams/subtitles must be proxied through /api/player/proxy to bypass CORS/Referer checks */
const PROXY_HOSTS = new Set([
  "vixsrc.to",
  "vixsrc.me",
  "www.vixsrc.to",
  "lightspeed.st",
  "www.lightspeed.st",
]);

function shouldProxy(url: string): boolean {
  try {
    return PROXY_HOSTS.has(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

function proxySourceUrl(rawUrl: string, origin: string): string {
  return `${origin}/api/player/proxy?url=${encodeURIComponent(rawUrl)}`;
}

function rewriteSourcesForBrowser(
  result: AggregationResponse,
  origin: string
): AggregationResponse {
  return {
    ...result,
    subtitles: result.subtitles.map((sub) =>
      shouldProxy(sub.url) ? { ...sub, url: proxySourceUrl(sub.url, origin) } : sub
    ),
    sources: result.sources.map((s: ValidatedSource) => {
      if (!s.playable) return s;
      const rewrittenSubs = s.subtitles.map((sub) =>
        shouldProxy(sub.url) ? { ...sub, url: proxySourceUrl(sub.url, origin) } : sub
      );
      return {
        ...s,
        url: shouldProxy(s.url) ? proxySourceUrl(s.url, origin) : s.url,
        subtitles: rewrittenSubs,
      };
    }),
  };
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Instance-local, best-effort protection on Vercel serverless.
const rateLimiter = new SlidingWindowRateLimiter(30, 60_000);
const concurrencyLimiter = new ConcurrencyLimiter(10);

export async function GET(request: NextRequest) {
  const clientKey = getClientKey(request.headers, "sources");
  const rate = rateLimiter.consume(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)),
        },
      }
    );
  }

  let query;
  try {
    query = parseMediaQuery(new URL(request.url).searchParams);
  } catch (err) {
    const message =
      err instanceof ZodError ? err.issues[0]?.message ?? "Invalid query" : "Invalid query";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const remoteConfig = getRemoteBackendConfig();
    const result = await concurrencyLimiter.run(() =>
      remoteConfig.enabled
        ? fetchSourcesFromRemoteBackend(query, remoteConfig)
        : aggregateSources(query)
    );
    const origin = new URL(request.url).origin;
    const browserResult = rewriteSourcesForBrowser(result, origin);
    return NextResponse.json(browserResult, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof ConcurrencyLimitError) {
      return NextResponse.json(
        { error: "Service busy, please retry shortly" },
        { status: 503 }
      );
    }
    if (err instanceof RemoteBackendError) {
      logPlayerWarning("api:sources:remote", err);
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    logPlayerWarning("api:sources", err);
    return NextResponse.json(
      { error: "Failed to aggregate sources" },
      { status: 500 }
    );
  }
}
