import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  SlidingWindowRateLimiter,
  getClientKey,
} from "@/lib/player/security/rate-limit";

const adminReadLimiter = new SlidingWindowRateLimiter(60, 60_000);
const adminMutateLimiter = new SlidingWindowRateLimiter(20, 60_000);

function isSameOriginRequest(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "same-origin") {
    return true;
  }

  return false;
}

export async function requireAdminApi(
  request: NextRequest,
  scope = "admin-xtream"
): Promise<
  | { ok: true; adminId: string }
  | { ok: false; response: NextResponse }
> {
  if (!isSameOriginRequest(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "CSRF validation failed: invalid request origin." },
        { status: 403 }
      ),
    };
  }

  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(
    request.method.toUpperCase()
  );
  const limiter = isMutation ? adminMutateLimiter : adminReadLimiter;
  const key = getClientKey(request.headers, scope);
  const limit = limiter.consume(key);
  if (!limit.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Too many admin requests. Please wait a moment." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)),
          },
        }
      ),
    };
  }

  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (session.user.role !== "ADMIN") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, adminId: session.user.id };
}
