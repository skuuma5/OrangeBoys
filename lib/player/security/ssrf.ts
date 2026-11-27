import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { LookupFunction } from "node:net";
import type { SafeRequestFn, SafeRequestOptions, SafeResponse } from "../types";

export class SsrfError extends Error {
  readonly code: string;
  constructor(message: string, code = "SSRF_BLOCKED") {
    super(message);
    this.name = "SsrfError";
    this.code = code;
  }
}

export class ResponseTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Response exceeded maximum allowed size of ${maxBytes} bytes`);
    this.name = "ResponseTooLargeError";
  }
}

const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_MAX_REDIRECTS = 5;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateIPv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  return (
    a === 0 || // "this" network 0.0.0.0/8
    a === 10 || // RFC1918 10.0.0.0/8
    a === 127 || // loopback 127.0.0.0/8
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
    (a === 169 && b === 254) || // link-local + cloud metadata 169.254.0.0/16
    (a === 172 && b >= 16 && b <= 31) || // RFC1918 172.16.0.0/12
    (a === 192 && b === 0 && c === 0) || // IETF protocol assignments 192.0.0.0/24
    (a === 192 && b === 0 && c === 2) || // TEST-NET-1
    (a === 192 && b === 168) || // RFC1918 192.168.0.0/16
    (a === 198 && (b === 18 || b === 19)) || // benchmarking 198.18.0.0/15
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast 224.0.0.0/4 + reserved 240.0.0.0/4 + broadcast
  );
}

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

function isPrivateIPv6(groups: number[]): boolean {
  const v4 = (hi: number, lo: number) =>
    isPrivateIPv4([hi >> 8, hi & 0xff, lo >> 8, lo & 0xff]);
  const zeroRange = (from: number, to: number) =>
    groups.slice(from, to).every((n) => n === 0);

  // :: (unspecified), ::1 (loopback), ::a.b.c.d, ::ffff:a.b.c.d (IPv4-mapped)
  if (zeroRange(0, 5) && (groups[5] === 0 || groups[5] === 0xffff)) {
    if (zeroRange(0, 7) && (groups[7] === 0 || groups[7] === 1)) return true;
    return v4(groups[6], groups[7]);
  }
  // ::ffff:0:a.b.c.d (SIIT)
  if (zeroRange(0, 4) && groups[4] === 0xffff && groups[5] === 0) {
    return v4(groups[6], groups[7]);
  }
  // 64:ff9b::/96 (NAT64)
  if (groups[0] === 0x64 && groups[1] === 0xff9b && zeroRange(2, 6)) {
    return v4(groups[6], groups[7]);
  }
  // 2002::/16 (6to4)
  if (groups[0] === 0x2002) {
    return v4(groups[1], groups[2]);
  }
  // fc00::/7 (ULA), fe80::/10 (link-local), fec0::/10 (site-local), ff00::/8 (multicast)
  return groups[0] >= 0xfc00;
}

/**
 * Returns true if the given IP literal belongs to any private, loopback,
 * link-local, CGNAT, metadata, multicast, or reserved address range.
 */
export function isPrivateAddress(address: string): boolean {
  const normalized = address
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/%.+$/, "");

  if (!normalized) return true;
  if (normalized.includes(":")) {
    const parsed = parseIPv6(normalized);
    return parsed ? isPrivateIPv6(parsed) : true;
  }
  const v4 = parseIPv4(normalized);
  return v4 ? isPrivateIPv4(v4) : true;
}

export interface SafeRequestConfig {
  /** Test-only allowlist of exact origins (e.g. `http://127.0.0.1:12345`). */
  testAllowOrigins?: ReadonlySet<string>;
  /** Test-only DNS lookup override to simulate DNS rebinding / private DNS answers. */
  lookupOverride?: LookupFunction;
}

/**
 * Validates URL syntax, scheme (http/https only), absence of credentials,
 * and rejects blocked hostnames or private literal IPs.
 */
export function guardUrl(
  rawUrl: string,
  config?: SafeRequestConfig
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfError("Invalid URL", "INVALID_URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfError(
      `Unsupported protocol: ${parsed.protocol}`,
      "UNSUPPORTED_SCHEME"
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfError("Credentials in URL are not allowed", "CREDENTIALS_BLOCKED");
  }

  if (config?.testAllowOrigins?.has(parsed.origin)) {
    return parsed;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new SsrfError(`Blocked hostname: ${host}`, "HOSTNAME_BLOCKED");
  }

  if (net.isIP(host) && isPrivateAddress(host)) {
    throw new SsrfError(`Blocked private IP literal: ${host}`, "PRIVATE_IP_BLOCKED");
  }

  return parsed;
}

function createGuardedAgents(config?: SafeRequestConfig): {
  httpAgent: http.Agent;
  httpsAgent: https.Agent;
} {
  const baseLookup: LookupFunction =
    config?.lookupOverride ?? (dns.lookup as LookupFunction);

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
        if (isPrivateAddress(entry.address)) {
          callback(
            new SsrfError(
              `DNS resolved to blocked private address: ${entry.address}`,
              "DNS_PRIVATE_IP"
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
      const isTestAllowed = Boolean(config?.testAllowOrigins?.has(origin));

      if (net.isIP(host) && isPrivateAddress(host) && !isTestAllowed) {
        const err = new SsrfError(
          `Blocked connection to private IP: ${host}`,
          "PRIVATE_IP_BLOCKED"
        );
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

  // keepAlive: false ensures each request performs fresh DNS/socket checks and leaves no dangling handles.
  const httpAgent = wrapAgent(new http.Agent({ keepAlive: false }));
  const httpsAgent = wrapAgent(
    new https.Agent({ keepAlive: false, rejectUnauthorized: true })
  );

  return { httpAgent, httpsAgent };
}

function sendSingleHop(
  target: URL,
  options: SafeRequestOptions,
  agents: { httpAgent: http.Agent; httpsAgent: https.Agent }
): Promise<{
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const method = options.method ?? "GET";
  const isHttps = target.protocol === "https:";
  const transport = isHttps ? https : http;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      fn();
    };

    const req = transport.request(
      target,
      {
        method,
        headers: options.headers,
        agent: isHttps ? agents.httpsAgent : agents.httpAgent,
        rejectUnauthorized: true,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on("data", (chunk: Buffer | string) => {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          totalBytes += buf.length;
          if (totalBytes > maxBytes) {
            req.destroy();
            res.destroy();
            finish(() => reject(new ResponseTooLargeError(maxBytes)));
            return;
          }
          chunks.push(buf);
        });

        res.on("end", () => {
          finish(() =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              body: Buffer.concat(chunks),
            })
          );
        });

        res.on("error", (err) => {
          finish(() => reject(err));
        });
      }
    );

    const onAbort = () => {
      req.destroy(new Error("Request aborted"));
      finish(() => reject(new Error("Request aborted")));
    };

    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });

    const timer = setTimeout(() => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
      finish(() => reject(new Error(`Request timed out after ${timeoutMs}ms`)));
    }, timeoutMs);

    req.on("error", (err) => {
      finish(() => reject(err));
    });

    if (options.body !== undefined) {
      req.write(options.body);
    }
    req.end();
  });
}

/**
 * Creates an SSRF-guarded HTTP(S) client that validates URLs, DNS resolution,
 * literal IPs, every redirect hop, TLS certificates, timeouts, and response sizes.
 */
export function createSafeRequest(config?: SafeRequestConfig): SafeRequestFn {
  const agents = createGuardedAgents(config);

  return async function safeRequest(
    rawUrl: string,
    options: SafeRequestOptions = {}
  ): Promise<SafeResponse> {
    const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
    let currentUrl = guardUrl(rawUrl, config);

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const res = await sendSingleHop(currentUrl, options, agents);
      const isRedirect =
        res.status >= 300 && res.status < 400 && Boolean(res.headers.location);

      if (!isRedirect) {
        return {
          status: res.status,
          url: currentUrl.toString(),
          headers: res.headers,
          body: res.body,
          text: () => res.body.toString("utf8"),
          json: <T = unknown>() => JSON.parse(res.body.toString("utf8")) as T,
        };
      }

      if (hop === maxRedirects) {
        throw new SsrfError(
          `Exceeded maximum redirects (${maxRedirects})`,
          "TOO_MANY_REDIRECTS"
        );
      }

      const locationHeader = Array.isArray(res.headers.location)
        ? res.headers.location[0]
        : res.headers.location;
      if (!locationHeader) {
        throw new SsrfError("Empty redirect location", "INVALID_REDIRECT");
      }

      const nextRaw = new URL(locationHeader, currentUrl).toString();
      currentUrl = guardUrl(nextRaw, config);
    }

    throw new SsrfError("Redirect loop terminated unexpectedly", "TOO_MANY_REDIRECTS");
  };
}

/**
 * Default production SSRF-guarded request function.
 * All server-side outbound requests in the player backend must use this.
 */
export const safeRequest: SafeRequestFn = createSafeRequest();
