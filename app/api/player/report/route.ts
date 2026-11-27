import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { recordTelemetryReport } from "@/lib/player/engine/health";
import {
  SlidingWindowRateLimiter,
  getClientKey,
} from "@/lib/player/security/rate-limit";
import {
  isReportingEnabled,
  verifyReportToken,
} from "@/lib/player/security/report-token";
import { parsePlaybackReport } from "@/lib/player/security/url-validator";
import { logPlayerWarning } from "@/lib/player/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Instance-local, best-effort rate limit for telemetry reports.
const reportRateLimiter = new SlidingWindowRateLimiter(30, 60_000);

export async function POST(request: NextRequest) {
  if (!isReportingEnabled()) {
    return NextResponse.json(
      { error: "Playback reporting is disabled" },
      { status: 503 }
    );
  }

  const clientKey = getClientKey(request.headers, "report");
  const rate = reportRateLimiter.consume(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many reports" },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  let payload;
  try {
    payload = parsePlaybackReport(body);
  } catch (err) {
    const message =
      err instanceof ZodError ? err.issues[0]?.message ?? "Invalid payload" : "Invalid payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const verified = verifyReportToken(payload.token);
  if (!verified.ok) {
    const status = verified.reason === "disabled" ? 503 : 403;
    return NextResponse.json(
      { error: `Report rejected: ${verified.reason}` },
      { status }
    );
  }

  try {
    // Telemetry-only: does NOT affect ranking or circuit-breaker decisions.
    recordTelemetryReport(verified.claims.p, payload.outcome);
    return NextResponse.json({ accepted: true }, { status: 202 });
  } catch (err) {
    logPlayerWarning("api:report", err);
    return NextResponse.json(
      { error: "Failed to record report" },
      { status: 500 }
    );
  }
}
