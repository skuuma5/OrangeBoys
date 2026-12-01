import crypto from "node:crypto";
import http from "node:http";
import { ZodError } from "zod";
import { aggregateSources } from "../lib/player/engine/aggregator";
import { getProviderHealthSnapshot } from "../lib/player/engine/health";
import { getAllProviders } from "../lib/player/engine/registry";
import {
  ConcurrencyLimitError,
  ConcurrencyLimiter,
  SlidingWindowRateLimiter,
} from "../lib/player/security/rate-limit";
import { parseMediaQuery } from "../lib/player/security/url-validator";
import type { AggregationResponse, MediaQuery } from "../lib/player/types";
import { logPlayerWarning } from "../lib/player/utils/errors";

const MAX_URL_LENGTH = 2048;

export interface PlayerBackendServerOptions {
  /** Overrides `process.env.PLAYER_BACKEND_SECRET` (primarily for isolated tests). */
  secret?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  maxConcurrent?: number;
  aggregateFn?: (query: MediaQuery) => Promise<AggregationResponse>;
}

function getConfiguredSecret(override?: string): string | null {
  const value = (override !== undefined ? override : process.env.PLAYER_BACKEND_SECRET)?.trim();
  return value && value.length > 0 ? value : null;
}

export function verifyBackendSecret(
  providedHeader: string | string[] | undefined,
  expectedSecret: string
): boolean {
  const provided = Array.isArray(providedHeader) ? providedHeader[0] : providedHeader;
  if (typeof provided !== "string" || provided.length === 0) {
    return false;
  }

  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function getClientIp(req: http.IncomingMessage): string {
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(body);
}

export function createPlayerBackendServer(
  options: PlayerBackendServerOptions = {}
): http.Server {
  const rateLimiter = new SlidingWindowRateLimiter(
    options.rateLimitMax ?? 60,
    options.rateLimitWindowMs ?? 60_000
  );
  const concurrencyLimiter = new ConcurrencyLimiter(options.maxConcurrent ?? 15);
  const runAggregate = options.aggregateFn ?? ((q: MediaQuery) => aggregateSources(q));

  const server = http.createServer(async (req, res) => {
    try {
      const rawUrl = req.url ?? "/";
      if (rawUrl.length > MAX_URL_LENGTH) {
        sendJson(res, 414, { error: "Request URI too long" });
        return;
      }

      if (req.method !== "GET") {
        sendJson(
          res,
          405,
          { error: "Method not allowed" },
          { Allow: "GET" }
        );
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl, "http://localhost");
      } catch {
        sendJson(res, 400, { error: "Invalid request URL" });
        return;
      }

      const pathname = parsedUrl.pathname;

      if (pathname === "/health") {
        sendJson(res, 200, {
          status: "ok",
          service: "orangeboys-player-backend",
          uptimeSeconds: Math.floor(process.uptime()),
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (pathname !== "/sources" && pathname !== "/providers") {
        sendJson(res, 404, { error: "Not found" });
        return;
      }

      const expectedSecret = getConfiguredSecret(options.secret);
      if (!expectedSecret) {
        sendJson(res, 503, { error: "Player backend secret is not configured" });
        return;
      }

      if (!verifyBackendSecret(req.headers["x-player-backend-secret"], expectedSecret)) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }

      const rate = rateLimiter.consume(`${pathname}:${getClientIp(req)}`);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: "Too many requests" },
          { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) }
        );
        return;
      }

      if (pathname === "/providers") {
        const providers = getAllProviders().map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          supportedTypes: p.supportedTypes,
          supportsMovies: p.supportsMovies,
          supportsTV: p.supportsTV,
          timeoutMs: p.timeoutMs,
          health: getProviderHealthSnapshot(p.id, p.name, p.status),
        }));

        sendJson(res, 200, {
          providers,
          note: "Provider health and circuit-breaker state are instance-local and best-effort.",
        });
        return;
      }

      // GET /sources
      let query: MediaQuery;
      try {
        query = parseMediaQuery(parsedUrl.searchParams);
      } catch (err) {
        const message =
          err instanceof ZodError
            ? err.issues[0]?.message ?? "Invalid query"
            : "Invalid query";
        sendJson(res, 400, { error: message });
        return;
      }

      const result = await concurrencyLimiter.run(() => runAggregate(query));
      sendJson(res, 200, result);
    } catch (err) {
      if (err instanceof ConcurrencyLimitError) {
        sendJson(res, 503, { error: "Service busy, please retry shortly" });
        return;
      }
      logPlayerWarning("backend:server", err);
      sendJson(res, 500, { error: "Failed to process request" });
    }
  });

  // Protect against slowloris and align keep-alive with reverse proxies (Render).
  server.requestTimeout = 30_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 65_000;

  return server;
}

export function startPlayerBackendServer(
  port = Number(process.env.PORT || 4000),
  host = "0.0.0.0"
): http.Server {
  const server = createPlayerBackendServer();
  server.listen(port, host, () => {
    console.log(
      `[player-backend] listening on http://${host}:${port} (health: /health)`
    );
  });

  const shutdown = (signal: string) => {
    console.log(`[player-backend] received ${signal}, shutting down gracefully`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5_000).unref();
  };

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));

  return server;
}

if (typeof require !== "undefined" && require.main === module) {
  startPlayerBackendServer();
}
