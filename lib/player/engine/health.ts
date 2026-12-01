import type { CircuitState, ProviderHealthSnapshot, ProviderStatus } from "../types";
import { sanitizeErrorMessage } from "../utils/errors";

/**
 * Instance-local, best-effort provider health & circuit breaker.
 *
 * IMPORTANT:
 * - State is scoped to a single warm Vercel serverless instance.
 * - Circuit breaker decisions and reliability scores are driven ONLY by
 *   server-observed extraction/validation outcomes (`found` | `empty` | `failed`).
 * - Client playback reports are stored strictly as telemetry counters and NEVER
 *   affect ranking or circuit-breaker state.
 */

interface ProviderHealthRecord {
  successCount: number;
  emptyCount: number;
  failureCount: number;
  consecutiveFailures: number;
  totalLatencyMs: number;
  timedRuns: number;
  circuitOpenUntil: number;
  lastError?: string;
  // Telemetry-only counters from /api/player/report (never used for ranking/breaker)
  telemetryPlayed: number;
  telemetryFailed: number;
  telemetryStalled: number;
}

const FAIL_THRESHOLD = 4;
const COOLDOWN_MS = 10 * 60 * 1000;

const records = new Map<string, ProviderHealthRecord>();

function getOrCreate(providerId: string): ProviderHealthRecord {
  let rec = records.get(providerId);
  if (!rec) {
    rec = {
      successCount: 0,
      emptyCount: 0,
      failureCount: 0,
      consecutiveFailures: 0,
      totalLatencyMs: 0,
      timedRuns: 0,
      circuitOpenUntil: 0,
      telemetryPlayed: 0,
      telemetryFailed: 0,
      telemetryStalled: 0,
    };
    records.set(providerId, rec);
  }
  return rec;
}

export function shouldRunProvider(providerId: string, now = Date.now()): boolean {
  const rec = records.get(providerId);
  if (!rec || rec.circuitOpenUntil === 0) return true;
  if (now < rec.circuitOpenUntil) return false;
  // Half-open: allow one probe and re-arm cooldown so concurrent requests do not stampede.
  rec.circuitOpenUntil = now + COOLDOWN_MS;
  return true;
}

export function recordServerOutcome(
  providerId: string,
  outcome: "found" | "empty" | "failed",
  latencyMs: number,
  now = Date.now(),
  errorDetail?: unknown
): void {
  const rec = getOrCreate(providerId);
  if (outcome === "found") {
    rec.successCount++;
    rec.consecutiveFailures = 0;
    rec.circuitOpenUntil = 0;
    rec.lastError = undefined;
    rec.totalLatencyMs += Math.max(0, latencyMs);
    rec.timedRuns++;
  } else if (outcome === "empty") {
    // Empty = upstream reachable, no match for title -> closes half-open breaker.
    rec.emptyCount++;
    rec.consecutiveFailures = 0;
    rec.circuitOpenUntil = 0;
    rec.lastError = undefined;
  } else {
    rec.failureCount++;
    rec.consecutiveFailures++;
    if (errorDetail !== undefined) {
      rec.lastError = sanitizeErrorMessage(errorDetail);
    }
    if (rec.consecutiveFailures >= FAIL_THRESHOLD) {
      rec.circuitOpenUntil = now + COOLDOWN_MS;
    }
  }
}

/**
 * Records client playback telemetry ONLY. Does not modify reliability or breaker state.
 */
export function recordTelemetryReport(
  providerId: string,
  outcome: "played" | "failed" | "stalled"
): void {
  const rec = getOrCreate(providerId);
  if (outcome === "played") rec.telemetryPlayed++;
  else if (outcome === "failed") rec.telemetryFailed++;
  else rec.telemetryStalled++;
}

export function getServerReliabilityScore(providerId: string): number {
  const rec = records.get(providerId);
  if (!rec) return 0.5;
  const total = rec.successCount + rec.failureCount;
  if (total === 0) return 0.5;
  return rec.successCount / total;
}

export function getCircuitState(providerId: string, now = Date.now()): CircuitState {
  const rec = records.get(providerId);
  if (!rec || rec.circuitOpenUntil === 0) return "closed";
  return now < rec.circuitOpenUntil ? "open" : "half-open";
}

export function getProviderHealthSnapshot(
  providerId: string,
  name: string,
  status: ProviderStatus,
  now = Date.now()
): ProviderHealthSnapshot {
  const rec = getOrCreate(providerId);
  return {
    providerId,
    name,
    status,
    circuitState: getCircuitState(providerId, now),
    consecutiveFailures: rec.consecutiveFailures,
    successCount: rec.successCount,
    emptyCount: rec.emptyCount,
    failureCount: rec.failureCount,
    avgLatencyMs: rec.timedRuns > 0 ? Math.round(rec.totalLatencyMs / rec.timedRuns) : 0,
    ...(rec.lastError ? { lastError: rec.lastError } : {}),
    scope: "instance-local",
  };
}

export function resetHealthForTest(): void {
  records.clear();
}
