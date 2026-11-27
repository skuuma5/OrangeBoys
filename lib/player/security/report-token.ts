import crypto from "node:crypto";

const DEFAULT_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_USED_TOKENS = 5_000;

// Instance-local best-effort replay guard for already-submitted report tokens.
const usedTokenIds = new Map<string, number>();

export interface ReportTokenClaims {
  /** Provider ID */
  p: string;
  /** Truncated SHA-256 of source URL */
  s: string;
  /** Media key (e.g. movie:550) */
  m: string;
  /** Unique token ID */
  jti: string;
  /** Expiration epoch ms */
  exp: number;
}

function getDedicatedSecret(): string | null {
  // Dedicated secret only — never fall back to NEXTAUTH_SECRET.
  const secret = process.env.PLAYER_REPORT_SECRET?.trim();
  return secret && secret.length > 0 ? secret : null;
}

export function isReportingEnabled(): boolean {
  return getDedicatedSecret() !== null;
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

function hashSourceUrl(url: string): string {
  return crypto.createHash("sha256").update(url).digest("hex").slice(0, 16);
}

/**
 * Mints a signed report token for a source returned by `/api/player/sources`.
 * Returns `undefined` when `PLAYER_REPORT_SECRET` is not configured.
 */
export function mintReportToken(
  input: { providerId: string; sourceUrl: string; mediaKey: string },
  ttlMs = DEFAULT_TOKEN_TTL_MS,
  now = Date.now()
): string | undefined {
  const secret = getDedicatedSecret();
  if (!secret) return undefined;

  const claims: ReportTokenClaims = {
    p: input.providerId,
    s: hashSourceUrl(input.sourceUrl),
    m: input.mediaKey,
    jti: crypto.randomBytes(8).toString("hex"),
    exp: now + ttlMs,
  };

  const encoded = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export type VerifyReportTokenResult =
  | { ok: true; claims: ReportTokenClaims }
  | { ok: false; reason: "disabled" | "malformed" | "invalid_signature" | "expired" | "replayed" };

/**
 * Verifies a playback report token using constant-time HMAC comparison
 * and instance-local single-use replay protection.
 */
export function verifyReportToken(
  token: string,
  now = Date.now()
): VerifyReportTokenResult {
  const secret = getDedicatedSecret();
  if (!secret) return { ok: false, reason: "disabled" };

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf(".")) {
    return { ok: false, reason: "malformed" };
  }

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) {
    return { ok: false, reason: "malformed" };
  }

  const expectedSig = signPayload(encoded, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { ok: false, reason: "invalid_signature" };
  }

  let claims: ReportTokenClaims;
  try {
    claims = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as ReportTokenClaims;
  } catch {
    return { ok: false, reason: "malformed" };
  }

  if (
    !claims ||
    typeof claims.p !== "string" ||
    typeof claims.s !== "string" ||
    typeof claims.m !== "string" ||
    typeof claims.jti !== "string" ||
    typeof claims.exp !== "number"
  ) {
    return { ok: false, reason: "malformed" };
  }

  if (claims.exp <= now) {
    return { ok: false, reason: "expired" };
  }

  // Prune expired entries opportunistically
  usedTokenIds.forEach((exp, jti) => {
    if (exp <= now) usedTokenIds.delete(jti);
  });

  if (usedTokenIds.has(claims.jti)) {
    return { ok: false, reason: "replayed" };
  }

  usedTokenIds.set(claims.jti, claims.exp);
  if (usedTokenIds.size > MAX_USED_TOKENS) {
    const oldest = usedTokenIds.keys().next().value;
    if (oldest !== undefined) usedTokenIds.delete(oldest);
  }

  return { ok: true, claims };
}

export function resetUsedReportTokensForTest(): void {
  usedTokenIds.clear();
}
