import { xtreamRequest, type XtreamNetworkPolicy } from "./ssrf";

export const XTREAM_USER_AGENT = "VLC/3.0.18 LibVLC/3.0.18";

export interface XtreamCredentials {
  serverUrl: string;
  username: string;
  password: string;
  allowPrivateNetwork?: boolean;
}

export interface XtreamConnectionResult {
  ok: boolean;
  status: "connected" | "unauthorized" | "expired" | "unreachable" | "error";
  message: string;
  accountInfo?: {
    status: string;
    expiresAt: string | null;
    maxConnections: string | null;
    activeConnections: string | null;
  };
}

export interface XtreamCategoryItem {
  externalId: string;
  name: string;
}

export interface XtreamChannelItem {
  externalStreamId: string;
  channelNumber: number | null;
  name: string;
  logoUrl: string | null;
  categoryExternalId: string | null;
  epgChannelId: string | null;
}

export interface EpgProgramItem {
  title: string;
  description: string | null;
  startIso: string;
  endIso: string;
  isLive: boolean;
  progress: number; // 0 to 100
}

export interface EpgChannelData {
  current: EpgProgramItem | null;
  upcoming: EpgProgramItem[];
  slots: EpgProgramItem[];
}

export function normalizeXtreamBaseUrl(rawUrl: string): string {
  let u = rawUrl.trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) {
    u = `http://${u}`;
  }
  u = u.replace(/\/+$/, "");
  return u;
}

function buildPolicy(creds: XtreamCredentials): XtreamNetworkPolicy {
  const normalized = normalizeXtreamBaseUrl(creds.serverUrl);
  const hostname = new URL(normalized).hostname.toLowerCase();
  return {
    allowPrivateNetwork: Boolean(creds.allowPrivateNetwork),
    allowedHosts: new Set([hostname]),
  };
}

function buildApiUrl(
  creds: XtreamCredentials,
  params: Record<string, string>
): string {
  const base = normalizeXtreamBaseUrl(creds.serverUrl);
  const url = new URL(`${base}/player_api.php`);
  url.searchParams.set("username", creds.username);
  url.searchParams.set("password", creds.password);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url.toString();
}

/**
 * Safely decodes Xtream EPG text which may be Base64-encoded UTF-8 or plain text.
 */
export function decodeXtreamText(input: unknown): string {
  if (input === null || input === undefined) return "";
  const raw = String(input).trim();
  if (!raw) return "";

  // Only attempt Base64 decode when it matches Base64 alphabet & padding cleanly
  if (/^[A-Za-z0-9+/=]+$/.test(raw) && raw.length % 4 === 0 && raw.length >= 4) {
    try {
      const decoded = Buffer.from(raw, "base64").toString("utf8").trim();
      // Verify round-trip or printable UTF-8 (avoid garbling plain ASCII words like "News")
      const reEncoded = Buffer.from(decoded, "utf8").toString("base64");
      if (reEncoded === raw && decoded.length > 0 && !/[\uFFFD\x00-\x08\x0E-\x1F]/.test(decoded)) {
        return decoded;
      }
    } catch {
      // Fall through to plain text
    }
  }
  return raw;
}

function parseEpgTimestamp(tsValue: unknown, fallbackDateStr: unknown): Date | null {
  if (tsValue !== null && tsValue !== undefined && String(tsValue).trim() !== "") {
    const num = Number(tsValue);
    if (Number.isFinite(num) && num > 0) {
      // Xtream timestamps are Unix seconds; guard against milliseconds
      const ms = num > 1e12 ? num : num * 1000;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  if (typeof fallbackDateStr === "string" && fallbackDateStr.trim()) {
    const parsed = new Date(fallbackDateStr.trim().replace(" ", "T") + "Z");
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

export async function testXtreamConnection(
  creds: XtreamCredentials
): Promise<XtreamConnectionResult> {
  try {
    const url = buildApiUrl(creds, {});
    const res = await xtreamRequest(
      url,
      {
        headers: { "User-Agent": XTREAM_USER_AGENT, Accept: "application/json" },
        timeoutMs: 12_000,
        maxBytes: 1024 * 1024,
      },
      buildPolicy(creds)
    );

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        status: "unauthorized",
        message: `Provider rejected credentials (HTTP ${res.status}).`,
      };
    }
    if (res.status < 200 || res.status >= 300) {
      return {
        ok: false,
        status: "unreachable",
        message: `Provider returned HTTP ${res.status}.`,
      };
    }

    const data = res.json<{
      user_info?: {
        auth?: number | string;
        status?: string;
        exp_date?: string | number | null;
        max_connections?: string | number;
        active_cons?: string | number;
      };
    }>();

    const userInfo = data?.user_info;
    if (!userInfo || Number(userInfo.auth) !== 1) {
      return {
        ok: false,
        status: "unauthorized",
        message: "Invalid Xtream username or password.",
      };
    }

    const accountStatus = String(userInfo.status ?? "Active");
    const isExpired = accountStatus.toLowerCase() === "expired";
    let expiresAt: string | null = null;
    if (userInfo.exp_date) {
      const expNum = Number(userInfo.exp_date);
      if (Number.isFinite(expNum) && expNum > 0) {
        expiresAt = new Date(expNum * 1000).toISOString();
      }
    }

    if (isExpired) {
      return {
        ok: false,
        status: "expired",
        message: "Xtream account has expired.",
        accountInfo: {
          status: accountStatus,
          expiresAt,
          maxConnections: userInfo.max_connections ? String(userInfo.max_connections) : null,
          activeConnections: userInfo.active_cons ? String(userInfo.active_cons) : null,
        },
      };
    }

    return {
      ok: true,
      status: "connected",
      message: "Connected to Xtream provider.",
      accountInfo: {
        status: accountStatus,
        expiresAt,
        maxConnections: userInfo.max_connections ? String(userInfo.max_connections) : null,
        activeConnections: userInfo.active_cons ? String(userInfo.active_cons) : null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      status: "error",
      message: err instanceof Error ? err.message : "Failed to connect to Xtream provider.",
    };
  }
}

export async function fetchLiveCategories(
  creds: XtreamCredentials
): Promise<XtreamCategoryItem[]> {
  const url = buildApiUrl(creds, { action: "get_live_categories" });
  const res = await xtreamRequest(
    url,
    {
      headers: { "User-Agent": XTREAM_USER_AGENT, Accept: "application/json" },
      timeoutMs: 20_000,
    },
    buildPolicy(creds)
  );

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Failed to fetch live categories (HTTP ${res.status})`);
  }

  const list = res.json<unknown>();
  if (!Array.isArray(list)) return [];

  const results: XtreamCategoryItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = rec.category_id != null ? String(rec.category_id).trim() : "";
    const name = rec.category_name != null ? String(rec.category_name).trim() : "";
    if (id && name) {
      results.push({ externalId: id, name });
    }
  }
  return results;
}

export async function fetchLiveStreams(
  creds: XtreamCredentials
): Promise<XtreamChannelItem[]> {
  const url = buildApiUrl(creds, { action: "get_live_streams" });
  const res = await xtreamRequest(
    url,
    {
      headers: { "User-Agent": XTREAM_USER_AGENT, Accept: "application/json" },
      timeoutMs: 45_000,
      maxBytes: 25 * 1024 * 1024, // 25 MB cap for large channel lists
    },
    buildPolicy(creds)
  );

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Failed to fetch live streams (HTTP ${res.status})`);
  }

  const list = res.json<unknown>();
  if (!Array.isArray(list)) return [];

  const results: XtreamChannelItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const streamId = rec.stream_id != null ? String(rec.stream_id).trim() : "";
    const name = rec.name != null ? String(rec.name).trim() : "";
    if (!streamId || !name) continue;

    const rawLogo = rec.stream_icon != null ? String(rec.stream_icon).trim() : "";
    const logoUrl = /^https?:\/\//i.test(rawLogo) ? rawLogo : null;
    const catId = rec.category_id != null ? String(rec.category_id).trim() : "";
    const epgId = rec.epg_channel_id != null ? String(rec.epg_channel_id).trim() : "";
    const rawNum = rec.num != null ? Number(rec.num) : NaN;
    const channelNumber =
      Number.isFinite(rawNum) && rawNum > 0 ? Math.floor(rawNum) : null;

    results.push({
      externalStreamId: streamId,
      channelNumber,
      name,
      logoUrl,
      categoryExternalId: catId || null,
      epgChannelId: epgId || null,
    });
  }
  return results;
}

export async function fetchShortEpg(
  creds: XtreamCredentials,
  streamId: string,
  limit = 12
): Promise<EpgChannelData> {
  try {
    const url = buildApiUrl(creds, {
      action: "get_short_epg",
      stream_id: streamId,
      limit: String(limit),
    });
    const res = await xtreamRequest(
      url,
      {
        headers: { "User-Agent": XTREAM_USER_AGENT, Accept: "application/json" },
        timeoutMs: 8_000,
        maxBytes: 1024 * 1024,
      },
      buildPolicy(creds)
    );

    if (res.status < 200 || res.status >= 300) {
      return { current: null, upcoming: [], slots: [] };
    }

    const data = res.json<{ epg_listings?: unknown[] }>();
    const listings = Array.isArray(data?.epg_listings) ? data.epg_listings : [];
    const nowMs = Date.now();

    const parsed: EpgProgramItem[] = [];
    for (const raw of listings) {
      if (!raw || typeof raw !== "object") continue;
      const rec = raw as Record<string, unknown>;
      const title = decodeXtreamText(rec.title);
      if (!title) continue;

      const startDate = parseEpgTimestamp(rec.start_timestamp, rec.start);
      const endDate = parseEpgTimestamp(rec.stop_timestamp, rec.end);
      if (!startDate || !endDate || endDate.getTime() <= startDate.getTime()) continue;

      const startMs = startDate.getTime();
      const endMs = endDate.getTime();
      const isLive = nowMs >= startMs && nowMs < endMs;
      const total = endMs - startMs;
      const progress = isLive
        ? Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / total) * 100)))
        : nowMs >= endMs
          ? 100
          : 0;

      const desc = decodeXtreamText(rec.description);
      parsed.push({
        title,
        description: desc || null,
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
        isLive,
        progress,
      });
    }

    parsed.sort(
      (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
    );
    const current = parsed.find((p) => p.isLive) ?? null;
    const upcoming = parsed.filter((p) => new Date(p.startIso).getTime() > nowMs).slice(0, 4);
    return { current, upcoming, slots: parsed };
  } catch {
    return { current: null, upcoming: [], slots: [] };
  }
}

export function buildUpstreamStreamUrl(
  creds: XtreamCredentials,
  streamId: string,
  ext: "m3u8" | "ts" = "m3u8"
): string {
  const base = normalizeXtreamBaseUrl(creds.serverUrl);
  const safeUser = encodeURIComponent(creds.username);
  const safePass = encodeURIComponent(creds.password);
  const safeId = encodeURIComponent(streamId);
  return `${base}/live/${safeUser}/${safePass}/${safeId}.${ext}`;
}
