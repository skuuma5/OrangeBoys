import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import {
  aggregateSources,
  clearAggregatorCacheForTest,
} from "../engine/aggregator";
import {
  getCircuitState,
  getServerReliabilityScore,
  recordServerOutcome,
  recordTelemetryReport,
  resetHealthForTest,
  shouldRunProvider,
} from "../engine/health";
import { rankSources, scoreSource } from "../engine/ranker";
import { validateSourceCandidate } from "../engine/validator";
import {
  ConcurrencyLimitError,
  ConcurrencyLimiter,
  SlidingWindowRateLimiter,
} from "../security/rate-limit";
import {
  mintReportToken,
  resetUsedReportTokensForTest,
  verifyReportToken,
  isReportingEnabled,
} from "../security/report-token";
import {
  ResponseTooLargeError,
  SsrfError,
  createSafeRequest,
  isPrivateAddress,
  safeRequest,
} from "../security/ssrf";
import { parseMediaQuery, parsePlaybackReport } from "../security/url-validator";
import type { PlayerProvider } from "../types";

async function startTestServer(
  handler: http.RequestListener
): Promise<{ server: http.Server; origin: string; port: number }> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  return { server, origin: `http://127.0.0.1:${port}`, port };
}

test("SSRF: classifies private IPv4 and IPv6 addresses", () => {
  for (const addr of [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.5.4",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
    "2002:7f00:0001::1",
  ]) {
    assert.equal(isPrivateAddress(addr), true, `Expected ${addr} to be private`);
  }
  assert.equal(isPrivateAddress("8.8.8.8"), false);
  assert.equal(isPrivateAddress("1.1.1.1"), false);
  assert.equal(isPrivateAddress("2606:4700:4700::1111"), false);
});

test("SSRF: default safeRequest blocks loopback, localhost, and non-HTTP schemes", async () => {
  let hits = 0;
  const { server, origin } = await startTestServer((_req, res) => {
    hits++;
    res.end("secret");
  });

  try {
    await assert.rejects(() => safeRequest(`${origin}/`), SsrfError);
    await assert.rejects(
      () => safeRequest(`http://localhost:${new URL(origin).port}/`),
      SsrfError
    );
    await assert.rejects(() => safeRequest("file:///etc/passwd"), SsrfError);
    await assert.rejects(
      () => safeRequest("http://user:pass@example.com/"),
      SsrfError
    );
    assert.equal(hits, 0, "Blocked requests must never reach the local socket");
  } finally {
    server.close();
  }
});

test("SSRF: blocks DNS resolution returning private IP (DNS rebinding defense)", async () => {
  let hits = 0;
  const { server, port } = await startTestServer((_req, res) => {
    hits++;
    res.end("should-not-connect");
  });

  const guarded = createSafeRequest({
    lookupOverride: ((_hostname: string, _opts: unknown, cb: Function) => {
      cb(null, [{ address: "127.0.0.1", family: 4 }]);
    }) as never,
  });

  try {
    await assert.rejects(
      () => guarded(`http://public.example.test:${port}/stream.m3u8`),
      (err: unknown) => err instanceof SsrfError && err.code === "DNS_PRIVATE_IP"
    );
    assert.equal(hits, 0);
  } finally {
    server.close();
  }
});

test("SSRF: revalidates every redirect hop against private targets", async () => {
  let secretHits = 0;
  const secretServer = await startTestServer((_req, res) => {
    secretHits++;
    res.end("internal-secret");
  });

  const redirectServer = await startTestServer((req, res) => {
    if (req.url === "/to-secret") {
      res.writeHead(302, { Location: `${secretServer.origin}/secret` });
      res.end();
      return;
    }
    res.writeHead(302, { Location: "http://169.254.169.254/latest/meta-data/" });
    res.end();
  });

  // Only redirectServer is allowlisted as Hop 1; Hop 2 must be blocked.
  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([redirectServer.origin]),
  });

  try {
    await assert.rejects(
      () => testSafeReq(`${redirectServer.origin}/to-secret`),
      SsrfError
    );
    await assert.rejects(
      () => testSafeReq(`${redirectServer.origin}/to-metadata`),
      SsrfError
    );
    assert.equal(secretHits, 0, "Redirect to non-allowlisted loopback must be blocked");
  } finally {
    redirectServer.server.close();
    secretServer.server.close();
  }
});

test("SSRF: enforces maxBytes and timeoutMs on responses", async () => {
  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/huge") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(Buffer.alloc(32 * 1024, "a"));
      return;
    }
    if (req.url === "/slow") {
      setTimeout(() => {
        if (!res.destroyed) res.end("late");
      }, 400);
    }
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });

  try {
    await assert.rejects(
      () => testSafeReq(`${origin}/huge`, { maxBytes: 1024 }),
      ResponseTooLargeError
    );
    await assert.rejects(
      () => testSafeReq(`${origin}/slow`, { timeoutMs: 60 }),
      /timed out/i
    );
  } finally {
    server.close();
  }
});

test("Report tokens: disabled without PLAYER_REPORT_SECRET (never uses NEXTAUTH_SECRET)", () => {
  const prevReport = process.env.PLAYER_REPORT_SECRET;
  const prevAuth = process.env.NEXTAUTH_SECRET;
  try {
    delete process.env.PLAYER_REPORT_SECRET;
    process.env.NEXTAUTH_SECRET = "should-never-be-used-for-reports";

    assert.equal(isReportingEnabled(), false);
    assert.equal(
      mintReportToken({
        providerId: "p1",
        sourceUrl: "https://cdn.example.com/a.m3u8",
        mediaKey: "movie:550",
      }),
      undefined
    );
    assert.deepEqual(verifyReportToken("abc.def"), {
      ok: false,
      reason: "disabled",
    });
  } finally {
    if (prevReport !== undefined) process.env.PLAYER_REPORT_SECRET = prevReport;
    else delete process.env.PLAYER_REPORT_SECRET;
    if (prevAuth !== undefined) process.env.NEXTAUTH_SECRET = prevAuth;
    else delete process.env.NEXTAUTH_SECRET;
  }
});

test("Report tokens: validates HMAC signature, rejects tampering, expiry, and replay", () => {
  const prev = process.env.PLAYER_REPORT_SECRET;
  process.env.PLAYER_REPORT_SECRET = "test-dedicated-report-secret-32chars";
  resetUsedReportTokensForTest();

  try {
    const token = mintReportToken(
      {
        providerId: "p1",
        sourceUrl: "https://cdn.example.com/master.m3u8",
        mediaKey: "movie:550",
      },
      10_000,
      1_000
    );
    assert.ok(token);

    const first = verifyReportToken(token, 2_000);
    assert.equal(first.ok, true);

    const replay = verifyReportToken(token, 2_500);
    assert.deepEqual(replay, { ok: false, reason: "replayed" });

    const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    assert.deepEqual(verifyReportToken(tampered, 2_000), {
      ok: false,
      reason: "invalid_signature",
    });

    const expiredToken = mintReportToken(
      {
        providerId: "p1",
        sourceUrl: "https://cdn.example.com/master.m3u8",
        mediaKey: "movie:550",
      },
      100,
      1_000
    );
    assert.ok(expiredToken);
    assert.deepEqual(verifyReportToken(expiredToken, 5_000), {
      ok: false,
      reason: "expired",
    });
  } finally {
    resetUsedReportTokensForTest();
    if (prev !== undefined) process.env.PLAYER_REPORT_SECRET = prev;
    else delete process.env.PLAYER_REPORT_SECRET;
  }
});

test("Rate limiter and concurrency limiter enforce bounds", async () => {
  const rl = new SlidingWindowRateLimiter(2, 1_000);
  assert.equal(rl.consume("ip1", 100).allowed, true);
  assert.equal(rl.consume("ip1", 200).allowed, true);
  assert.equal(rl.consume("ip1", 300).allowed, false);
  assert.equal(rl.consume("ip1", 1_200).allowed, true);

  const cl = new ConcurrencyLimiter(1);
  let release!: () => void;
  const first = cl.run(
    () =>
      new Promise<string>((r) => {
        release = () => r("done");
      })
  );
  await assert.rejects(() => cl.run(async () => "second"), ConcurrencyLimitError);
  release();
  assert.equal(await first, "done");
});

test("Circuit breaker trips on failures, recovers on half-open, and ignores telemetry reports", () => {
  resetHealthForTest();

  for (let i = 0; i < 4; i++) {
    recordServerOutcome("provA", "failed", 100, 1_000);
  }
  assert.equal(getCircuitState("provA", 2_000), "open");
  assert.equal(shouldRunProvider("provA", 2_000), false);

  // After cooldown (10 min), allows one half-open probe
  const afterCooldown = 1_000 + 10 * 60 * 1000 + 1;
  assert.equal(shouldRunProvider("provA", afterCooldown), true);
  assert.equal(shouldRunProvider("provA", afterCooldown + 1), false);

  // Recovery closes breaker
  recordServerOutcome("provA", "found", 120, afterCooldown + 10);
  assert.equal(getCircuitState("provA", afterCooldown + 20), "closed");

  // Telemetry reports must NOT alter reliability or breaker state
  const beforeScore = getServerReliabilityScore("provA");
  for (let i = 0; i < 20; i++) {
    recordTelemetryReport("provA", "failed");
  }
  assert.equal(getServerReliabilityScore("provA"), beforeScore);
  assert.equal(getCircuitState("provA", afterCooldown + 20), "closed");
});

test("Validator & Aggregator: validates HLS, rejects HTML/DRM, and isolates failing providers", async () => {
  resetHealthForTest();
  clearAggregatorCacheForTest();

  // Build a fake MPEG-TS 3-packet buffer (0x47 every 188 bytes)
  const tsBuf = Buffer.alloc(188 * 3, 0);
  tsBuf[0] = 0x47;
  tsBuf[188] = 0x47;
  tsBuf[376] = 0x47;

  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/master.m3u8") {
      res.writeHead(200, {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",NAME="English",LANGUAGE="en",URI="/subs.vtt"',
          '#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1920x1080',
          "/media.m3u8",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/media.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(["#EXTM3U", "#EXT-X-TARGETDURATION:6", "#EXTINF:6.0,", "/seg0.ts"].join("\n"));
      return;
    }
    if (req.url === "/seg0.ts") {
      res.writeHead(200, { "Content-Type": "video/mp2t" });
      res.end(tsBuf);
      return;
    }
    if (req.url === "/fake-html.m3u8") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<html><body>Blocked</body></html>");
      return;
    }
    if (req.url === "/drm.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://fairplay.example"',
          "#EXTINF:6.0,",
          "/seg0.ts",
        ].join("\n")
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });

  try {
    // Direct validation checks
    const fakeRes = await validateSourceCandidate(
      {
        providerId: "mock",
        providerName: "Mock",
        url: `${origin}/fake-html.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(fakeRes.playable, false);

    const drmRes = await validateSourceCandidate(
      {
        providerId: "mock",
        providerName: "Mock",
        url: `${origin}/drm.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(drmRes.playable, false);

    // Aggregator with one working provider and one throwing provider
    const goodProvider: PlayerProvider = {
      id: "good",
      name: "Good",
      status: "enabled",
      supportedTypes: ["movie"],
      supportsMovies: true,
      supportsTV: false,
      timeoutMs: 3000,
      async extract() {
        return {
          streams: [
            {
              providerId: "good",
              providerName: "Good",
              url: `${origin}/master.m3u8`,
              format: "hls",
            },
          ],
        };
      },
    };

    const brokenProvider: PlayerProvider = {
      id: "broken",
      name: "Broken",
      status: "enabled",
      supportedTypes: ["movie"],
      supportsMovies: true,
      supportsTV: false,
      timeoutMs: 100,
      async extract() {
        throw new Error("upstream down");
      },
    };

    const result = await aggregateSources(
      { type: "movie", tmdbId: "550" },
      { providers: [goodProvider, brokenProvider], safeReq: testSafeReq, bypassCache: true }
    );

    assert.equal(result.providersChecked, 2);
    assert.equal(result.providersFailed, 1);
    assert.equal(result.sources.length, 1);
    assert.equal(result.sources[0].playable, true);
    assert.equal(result.sources[0].directPlaybackSupported, true);
    assert.equal(result.sources[0].quality, "1080p");
    assert.equal(result.sources[0].subtitles.length, 1);
  } finally {
    server.close();
  }
});

test("Input validation & ranker determinism", () => {
  assert.throws(() => parseMediaQuery(new URLSearchParams("type=tv&tmdbId=550")));
  assert.throws(() => parseMediaQuery(new URLSearchParams("type=movie&tmdbId=abc")));
  assert.deepEqual(parseMediaQuery(new URLSearchParams("type=movie&tmdbId=550")), {
    type: "movie",
    tmdbId: "550",
    season: undefined,
    episode: undefined,
  });
  assert.throws(() =>
    parsePlaybackReport({ token: "1234567890", outcome: "played", extra: true })
  );

  const s1 = {
    id: "1",
    providerId: "p1",
    providerName: "P1",
    url: "https://a.example/1.m3u8",
    format: "hls" as const,
    latencyMs: 100,
    playable: true,
    directPlaybackSupported: true,
    subtitles: [],
    audioTracks: [],
  };
  const s2 = {
    ...s1,
    id: "2",
    playable: false,
  };
  const ranked = rankSources([
    { ...s2, score: scoreSource(s2) },
    { ...s1, score: scoreSource(s1) },
  ]);
  assert.equal(ranked[0].id, "1");
});
