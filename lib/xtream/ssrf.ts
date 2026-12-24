import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { LookupFunction } from "node:net";
import { SsrfError, ResponseTooLargeError } from "@/lib/player/security/ssrf";

export interface XtreamNetworkPolicy {
  /** Allow RFC1918 / CGNAT private networks for explicitly admin-configured LAN/VPN providers. */
  allowPrivateNetwork?: boolean;
  /** Optional hostname allowlist (exact match, case-insensitive) for initial or pinned hosts. */
  allowedHosts?: ReadonlySet<string>;
  /** Optional test-only origin allowlist. */
  testAllowOrigins?: ReadonlySet<string>;
  /** Optional test-only DNS lookup override. */
  lookupOverride?: LookupFunction;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 15 * 1024 * 1024; // 15 MB for large live channel JSON catalogs
const DEFAULT_MAX_REDIRECTS = 5;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
]);

function parseIPv4(host: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;
  const octets = match.slice(1).map(Number);
  return octets.every((n) => n >= 0 && n <= 255) ? octets : null;
}

function parseIPv6(rawHost: string): number[] | null {
  let host = rawHost;
  const tail4 = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(host);
  if (tail4) {
    const octets = parseIPv4(tail4[2]);
    if (!octets) return null;
    host = `${tail4[1]}${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }

  const halves = host.split("::");
  if (halves.length > 2) return null;
  const splitGroups = (s: string) => (s ? s.split(":") : []);
  const head = splitGroups(halves[0]);
  const tail = halves.length === 2 ? splitGroups(halves[1]) : [];
  const fill = 8 - head.length - tail.length;
  if (halves.length === 1 ? fill !== 0 : fill < 0) return null;

  const groups = [...head, ...Array(fill).fill("0"), ...tail].map((g) =>
    /^[0-9a-f]{1,4}$/i.test(g) ? Number.parseInt(g, 16) : Number.NaN
  );
  return groups.some(Number.isNaN) ? null : groups;
}

function classifyIPv4(octets: number[]): "always_blocked" | "private_lan" | "public" {
  const [a, b, c] = octets;
  // Always block: 0.0.0.0/8, loopback 127.0.0.0/8, link-local & cloud metadata 169.254.0.0/16, multicast/reserved >= 224
  if (a === 0 || a === 127 || (a === 169 && b === 254) || a >= 224) {
    return "always_blocked";
  }
  // Private LAN / VPN / CGNAT ranges
  if (
    a === 10 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  ) {
    return "private_lan";
  }
  return "public";
}

function classifyIPv6(groups: number[]): "always_blocked" | "private_lan" | "public" {
  const zeroRange = (from: number, to: number) =>
    groups.slice(from, to).every((n) => n === 0);

  const mapV4 = (hi: number, lo: number) =>
    classifyIPv4([hi >> 8, hi & 0xff, lo >> 8, lo & 0xff]);

  if (zeroRange(0, 5) && (groups[5] === 0 || groups[5] === 0xffff)) {
    if (zeroRange(0, 7) && (groups[7] === 0 || groups[7] === 1)) return "always_blocked";
    return mapV4(groups[6], groups[7]);
  }
  if (zeroRange(0, 4) && groups[4] === 0xffff && groups[5] === 0) {
    return mapV4(groups[6], groups[7]);
  }
  if (groups[0] === 0x64 && groups[1] === 0xff9b && zeroRange(2, 6)) {
    return mapV4(groups[6], groups[7]);
  }
  // Link-local fe80::/10 & multicast ff00::/8 always blocked
  if ((groups[0] & 0xffc0) === 0xfe80 || groups[0] >= 0xff00) {
    return "always_blocked";
  }
  // ULA fc00::/7
  if ((groups[0] & 0xfe00) === 0xfc00) {
    return "private_lan";
  }
  return "public";
}

export function isIpBlocked(address: string, allowPrivateNetwork: boolean): boolean {
  const normalized = address
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/%.+$/, "");

  if (!normalized) return true;
  if (normalized.includes(":")) {
    const parsed = parseIPv6(normalized);
    if (!parsed) return true;
    const cls = classifyIPv6(parsed);
    return cls === "always_blocked" || (cls === "private_lan" && !allowPrivateNetwork);
  }
  const v4 = parseIPv4(normalized);
  if (!v4) return true;
  const cls = classifyIPv4(v4);
  return cls === "always_blocked" || (cls === "private_lan" && !allowPrivateNetwork);
}

export function guardXtreamUrl(rawUrl: string, policy?: XtreamNetworkPolicy): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfError("Invalid URL", "INVALID_URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfError(`Unsupported protocol: ${parsed.protocol}`, "UNSUPPORTED_SCHEME");
  }

  if (parsed.username || parsed.password) {
    throw new SsrfError("Credentials in URL are not allowed", "CREDENTIALS_BLOCKED");
  }

  if (policy?.testAllowOrigins?.has(parsed.origin)) {
    return parsed;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal")
  ) {
    throw new SsrfError(`Blocked hostname: ${host}`, "HOSTNAME_BLOCKED");
  }

  if (policy?.allowedHosts && !policy.allowedHosts.has(host)) {
    throw new SsrfError(`Unauthorized host: ${host}`, "HOST_NOT_ALLOWED");
  }

  const allowPrivate = Boolean(policy?.allowPrivateNetwork);
  if (net.isIP(host) && isIpBlocked(host, allowPrivate)) {
    throw new SsrfError(`Blocked IP address: ${host}`, "IP_BLOCKED");
  }

  return parsed;
}

function createXtreamAgents(policy?: XtreamNetworkPolicy): {
  httpAgent: http.Agent;
  httpsAgent: https.Agent;
} {
  const allowPrivate = Boolean(policy?.allowPrivateNetwork);
  const baseLookup: LookupFunction =
    policy?.lookupOverride ?? (dns.lookup as LookupFunction);

  const guardedLookup: LookupFunction = ((
    hostname: string,
    options: unknown,
    callback: (err: NodeJS.ErrnoException | null, address: unknown, family?: number) => void
  ) => {
    const opts =
      typeof options === "object" && options !== null
        ? (options as dns.LookupOptions)
        : {};
    baseLookup(hostname, { ...opts, all: true }, (err, addresses) => {
      if (err) {
        callback(err, "");
        return;
      }
      const list = Array.isArray(addresses)
        ? addresses
        : [{ address: String(addresses), family: net.isIP(String(addresses)) || 4 }];

      if (list.length === 0) {
        callback(new SsrfError("DNS resolution returned no addresses", "DNS_EMPTY"), "");
        return;
      }

      for (const entry of list) {
        if (isIpBlocked(entry.address, allowPrivate)) {
          callback(
            new SsrfError(
              `DNS resolved to blocked address: ${entry.address}`,
              "DNS_BLOCKED_IP"
            ),
            ""
          );
          return;
        }
      }

      if (opts.all) {
        callback(null, list);
      } else {
        callback(null, list[0].address, list[0].family);
      }
    });
  }) as LookupFunction;

  const wrapAgent = <T extends http.Agent>(agent: T): T => {
    const agentAny = agent as unknown as {
      createConnection: (
        opts: net.TcpNetConnectOpts & { host?: string; hostname?: string; port?: number },
        cb?: (err: Error | null, socket?: net.Socket) => void
      ) => net.Socket | undefined;
    };
    const originalCreateConnection = agentAny.createConnection.bind(agent);

    agentAny.createConnection = (opts, cb) => {
      const host = String(opts.host || opts.hostname || "").replace(/^\[|\]$/g, "");
      const port = Number(opts.port || (agent instanceof https.Agent ? 443 : 80));
      const protocol = agent instanceof https.Agent ? "https:" : "http:";
      const defaultPort = agent instanceof https.Agent ? 443 : 80;
      const origin = `${protocol}//${host.includes(":") ? `[${host}]` : host}${port === defaultPort ? "" : `:${port}`}`;
      const isTestAllowed = Boolean(policy?.testAllowOrigins?.has(origin));

      if (net.isIP(host) && isIpBlocked(host, allowPrivate) && !isTestAllowed) {
        const err = new SsrfError(`Blocked connection to IP: ${host}`, "IP_BLOCKED");
        if (cb) process.nextTick(cb, err);
        return undefined;
      }

      return originalCreateConnection(
        isTestAllowed ? opts : { ...opts, lookup: guardedLookup },
        cb
      );
    };

    return agent;
  };

  // keepAlive: false ensures fresh DNS + socket validation on every request (prevents DNS rebinding)
  const httpAgent = wrapAgent(new http.Agent({ keepAlive: false }));
  const httpsAgent = wrapAgent(
    new https.Agent({ keepAlive: false, rejectUnauthorized: true })
  );

  return { httpAgent, httpsAgent };
}

export interface XtreamResponse {
  status: number;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  text: () => string;
  json: <T = unknown>() => T;
}

export interface XtreamRequestOptions {
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  signal?: AbortSignal;
}

function sendHop(
  target: URL,
  options: XtreamRequestOptions,
  agents: { httpAgent: http.Agent; httpsAgent: https.Agent }
): Promise<{
  status: number;
  headers: http.IncomingHttpHeaders;
  stream: http.IncomingMessage;
  cleanup: () => void;
}> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const method = options.method ?? "GET";
  const isHttps = target.protocol === "https:";
  const transport = isHttps ? https : http;

  return new Promise((resolve, reject) => {
    let settled = false;

    const req = transport.request(
      target,
      {
        method,
        headers: options.headers,
        agent: isHttps ? agents.httpsAgent : agents.httpAgent,
        rejectUnauthorized: true,
      },
      (res) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          stream: res,
          cleanup: () => {
            req.destroy();
            res.destroy();
          },
        });
      }
    );

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy(new Error("Request aborted"));
      reject(new Error("Request aborted"));
    };

    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      options.signal?.removeEventListener("abort", onAbort);
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      reject(err);
    });

    req.end();
  });
}

async function readStreamBounded(
  stream: http.IncomingMessage,
  maxBytes: number,
  cleanup: () => void
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    stream.on("data", (chunk: Buffer | string) => {
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      total += buf.length;
      if (total > maxBytes) {
        cleanup();
        reject(new ResponseTooLargeError(maxBytes));
        return;
      }
      chunks.push(buf);
    });

    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", (err) => reject(err));
  });
}

/**
 * Executes an SSRF-guarded buffered request, validating every redirect hop
 * and DNS resolution against the provided network policy.
 */
export async function xtreamRequest(
  rawUrl: string,
  options: XtreamRequestOptions = {},
  policy?: XtreamNetworkPolicy
): Promise<XtreamResponse> {
  const agents = createXtreamAgents(policy);
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  let currentUrl = guardXtreamUrl(rawUrl, policy);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await sendHop(currentUrl, options, agents);
    const isRedirect =
      res.status >= 300 && res.status < 400 && Boolean(res.headers.location);

    if (!isRedirect) {
      const body = await readStreamBounded(res.stream, maxBytes, res.cleanup);
      return {
        status: res.status,
        url: currentUrl.toString(),
        headers: res.headers,
        body,
        text: () => body.toString("utf8"),
        json: <T = unknown>() => JSON.parse(body.toString("utf8")) as T,
      };
    }

    res.cleanup();
    if (hop === maxRedirects) {
      throw new SsrfError(`Exceeded maximum redirects (${maxRedirects})`, "TOO_MANY_REDIRECTS");
    }

    const locationHeader = Array.isArray(res.headers.location)
      ? res.headers.location[0]
      : res.headers.location;
    if (!locationHeader) {
      throw new SsrfError("Empty redirect location", "INVALID_REDIRECT");
    }

    const nextRaw = new URL(locationHeader, currentUrl).toString();
    // Validate redirect destination (without host pinning if CDN redirect, but still SSRF-checked)
    currentUrl = guardXtreamUrl(nextRaw, {
      ...policy,
      allowedHosts: undefined,
    });
  }

  throw new SsrfError("Redirect loop terminated unexpectedly", "TOO_MANY_REDIRECTS");
}

/**
 * Executes an SSRF-guarded streaming request (for video segments & decryption keys),
 * returning a Web ReadableStream so large chunks are not buffered in memory.
 */
export async function xtreamStreamRequest(
  rawUrl: string,
  options: XtreamRequestOptions = {},
  policy?: XtreamNetworkPolicy
): Promise<{
  status: number;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: ReadableStream<Uint8Array>;
}> {
  const agents = createXtreamAgents(policy);
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  let currentUrl = guardXtreamUrl(rawUrl, policy);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await sendHop(currentUrl, options, agents);
    const isRedirect =
      res.status >= 300 && res.status < 400 && Boolean(res.headers.location);

    if (!isRedirect) {
      const webStream = new ReadableStream<Uint8Array>({
        start(controller) {
          res.stream.on("data", (chunk: Buffer) => {
            controller.enqueue(new Uint8Array(chunk));
          });
          res.stream.on("end", () => controller.close());
          res.stream.on("error", (err) => controller.error(err));
        },
        cancel() {
          res.cleanup();
        },
      });

      return {
        status: res.status,
        url: currentUrl.toString(),
        headers: res.headers,
        body: webStream,
      };
    }

    res.cleanup();
    if (hop === maxRedirects) {
      throw new SsrfError(`Exceeded maximum redirects (${maxRedirects})`, "TOO_MANY_REDIRECTS");
    }

    const locationHeader = Array.isArray(res.headers.location)
      ? res.headers.location[0]
      : res.headers.location;
    if (!locationHeader) {
      throw new SsrfError("Empty redirect location", "INVALID_REDIRECT");
    }

    const nextRaw = new URL(locationHeader, currentUrl).toString();
    currentUrl = guardXtreamUrl(nextRaw, {
      ...policy,
      allowedHosts: undefined,
    });
  }

  throw new SsrfError("Redirect loop terminated unexpectedly", "TOO_MANY_REDIRECTS");
}
