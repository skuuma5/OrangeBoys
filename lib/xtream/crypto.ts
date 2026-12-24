import crypto from "node:crypto";

const AES_ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEFAULT_SEGMENT_TTL_SEC = 300; // 5 minutes

export class XtreamConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XtreamConfigError";
  }
}

/**
 * Derives a 32-byte key strictly from XTREAM_ENCRYPTION_KEY.
 * Fails closed if XTREAM_ENCRYPTION_KEY is missing or empty.
 */
function getMasterKey(overrideKey?: string): Buffer {
  const raw = (overrideKey ?? process.env.XTREAM_ENCRYPTION_KEY ?? "").trim();
  if (!raw || raw.length < 16) {
    throw new XtreamConfigError(
      "XTREAM_ENCRYPTION_KEY is not configured (must be at least 16 characters)."
    );
  }
  // Support 64-char hex directly, otherwise derive a deterministic 32-byte key via SHA-256
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

function getSegmentHmacKey(overrideKey?: string): Buffer {
  const master = getMasterKey(overrideKey);
  return crypto.createHmac("sha256", master).update("xtream-hls-segment-v1").digest();
}

export function encryptSecret(plaintext: string, overrideKey?: string): string {
  const key = getMasterKey(overrideKey);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(AES_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: v1:<iv_b64url>:<tag_b64url>:<cipher_b64url>
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSecret(ciphertext: string, overrideKey?: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported encrypted secret format");
  }
  const key = getMasterKey(overrideKey);
  const iv = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  const data = Buffer.from(parts[3], "base64url");

  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new Error("Corrupted encrypted secret");
  }

  const decipher = crypto.createDecipheriv(AES_ALGO, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}

export interface SegmentTokenPayload {
  channelId: string;
  providerId: string;
  url: string;
  exp: number; // unix epoch seconds
}

export function signSegmentToken(
  params: { channelId: string; providerId: string; url: string; ttlSeconds?: number },
  overrideKey?: string
): string {
  const key = getSegmentHmacKey(overrideKey);
  const exp = Math.floor(Date.now() / 1000) + (params.ttlSeconds ?? DEFAULT_SEGMENT_TTL_SEC);
  const payload: SegmentTokenPayload = {
    channelId: params.channelId,
    providerId: params.providerId,
    url: params.url,
    exp,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySegmentToken(
  token: string,
  expected?: { channelId?: string; providerId?: string },
  overrideKey?: string
): SegmentTokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  try {
    const key = getSegmentHmacKey(overrideKey);
    const expectedSig = crypto.createHmac("sha256", key).update(body).digest();
    const providedSig = Buffer.from(sig, "base64url");
    if (
      providedSig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(providedSig, expectedSig)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as Partial<SegmentTokenPayload>;

    if (
      !parsed ||
      typeof parsed.channelId !== "string" ||
      typeof parsed.providerId !== "string" ||
      typeof parsed.url !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp < now) {
      return null;
    }

    if (expected?.channelId && parsed.channelId !== expected.channelId) {
      return null;
    }
    if (expected?.providerId && parsed.providerId !== expected.providerId) {
      return null;
    }

    return parsed as SegmentTokenPayload;
  } catch {
    return null;
  }
}
