import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { validateSourceCandidate } from "../engine/validator";
import {
  getProviderHealthSnapshot,
  recordServerOutcome,
  resetHealthForTest,
} from "../engine/health";
import { createVidLinkProvider } from "../providers/vidlink";
import { createVixSrcProvider } from "../providers/vixsrc";
import { createSafeRequest } from "../security/ssrf";
import { fetchTMDB } from "../../../lib/tmdb";

async function startTestServer(
  handler: http.RequestListener
): Promise<{ server: http.Server; origin: string }> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  return { server, origin: `http://127.0.0.1:${port}` };
}

test("VixSrc provider: extracts movie and TV episode playlists and handles failure modes", async () => {
  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/api/movie/550") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ src: "/embed/170060" }));
      return;
    }
    if (req.url === "/api/tv/1399/1/1") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ src: "/embed/629736" }));
      return;
    }
    if (req.url === "/embed/170060") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`
        <script>
          window.canPlayFHD = true;
          window.masterPlaylist = {
            url: '${origin}/playlist/170060',
            params: { 'token': 'tok123', 'expires': '1999999999' }
          };
        </script>
      `);
      return;
    }
    if (req.url === "/embed/629736") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`
        <script>
          window.masterPlaylist = {
            url: '${origin}/playlist/629736',
            params: { 'token': 'toktv', 'expires': '1999999999' }
          };
        </script>
      `);
      return;
    }
    if (req.url === "/api/movie/999999") {
      res.writeHead(404);
      res.end();
      return;
    }
    if (req.url === "/api/movie/888888") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ src: "/embed/broken" }));
      return;
    }
    if (req.url === "/embed/broken") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<html><body>No playlist here</body></html>");
      return;
    }
    if (req.url === "/api/movie/500") {
      res.writeHead(502);
      res.end("Bad Gateway");
      return;
    }
    if (req.url === "/api/movie/777") {
      setTimeout(() => {
        if (!res.destroyed) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ src: "/embed/170060" }));
        }
      }, 400);
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });
  const provider = createVixSrcProvider(origin);

  try {
    // 1. Movie extraction (with FHD)
    const movieRes = await provider.extract(
      { type: "movie", tmdbId: "550" },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(movieRes.streams.length, 1);
    assert.equal(movieRes.streams[0].format, "hls");
    assert.equal(movieRes.streams[0].quality, "1080p");
    assert.ok(movieRes.streams[0].url.includes("token=tok123"));
    assert.ok(movieRes.streams[0].url.includes("h=1"));

    // 2. TV episode extraction (without FHD -> quality undefined, not invented)
    const tvRes = await provider.extract(
      { type: "tv", tmdbId: "1399", season: 1, episode: 1 },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(tvRes.streams.length, 1);
    assert.equal(tvRes.streams[0].quality, undefined);
    assert.ok(tvRes.streams[0].url.includes("token=toktv"));

    // 3. Invalid ID -> empty
    const invalidRes = await provider.extract(
      { type: "movie", tmdbId: "not-a-number" },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(invalidRes.streams.length, 0);

    // 4. 404 missing title -> empty
    const missingRes = await provider.extract(
      { type: "movie", tmdbId: "999999" },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(missingRes.streams.length, 0);

    // 5. Malformed embed HTML -> empty
    const brokenHtmlRes = await provider.extract(
      { type: "movie", tmdbId: "888888" },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(brokenHtmlRes.streams.length, 0);

    // 6. Upstream 502 -> throws so circuit breaker tracks failure
    await assert.rejects(
      () =>
        provider.extract(
          { type: "movie", tmdbId: "500" },
          { safeRequest: testSafeReq, signal: new AbortController().signal }
        ),
      /502/
    );

    // 7. Provider abort/timeout
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 50);
    await assert.rejects(() =>
      provider.extract(
        { type: "movie", tmdbId: "777" },
        { safeRequest: testSafeReq, signal: ac.signal }
      )
    );
  } finally {
    server.close();
  }
});

test("Validator: validates AES-128 HLS (relative key, ciphertext segment) without exposing key bytes", async () => {
  const rawKey = crypto.randomBytes(16);
  const cipherSegment = crypto.randomBytes(2048);
  // Ensure first byte is not 0x47 or '<' so it simulates AES-128 ciphertext
  cipherSegment[0] = 0x04;

  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/master.m3u8") {
      res.writeHead(200, {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-STREAM-INF:BANDWIDTH=2150000,RESOLUTION=1280x720',
          "/variant.m3u8",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/variant.m3u8") {
      res.writeHead(200, {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(
        [
          "#EXTM3U",
          "#EXT-X-TARGETDURATION:6",
          '#EXT-X-KEY:METHOD=AES-128,URI="/storage/enc.key",IV=0x0102030405060708090a0b0c0d0e0f10',
          "#EXTINF:6.0,",
          "/seg0.ts",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/storage/enc.key") {
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(rawKey);
      return;
    }
    if (req.url === "/seg0.ts") {
      res.writeHead(206, {
        "Content-Type": "video/mp2t",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(cipherSegment);
      return;
    }
    if (req.url === "/disguised-ct.m3u8") {
      res.writeHead(200, {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(
        [
          "#EXTM3U",
          "#EXT-X-TARGETDURATION:6",
          '#EXT-X-KEY:METHOD=AES-128,URI="/storage/enc.key"',
          "#EXTINF:6.0,",
          "/disguised-seg.ts",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/disguised-seg.ts") {
      res.writeHead(206, {
        "Content-Type": "text/html",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(cipherSegment);
      return;
    }
    if (req.url === "/bad-key.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-KEY:METHOD=AES-128,URI="/html-key"',
          "#EXTINF:6.0,",
          "/seg0.ts",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/html-key") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<html>1234567890</html>");
      return;
    }
    if (req.url === "/multi-key-drm.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-KEY:METHOD=AES-128,URI="/storage/enc.key"',
          '#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://fairplay"',
          "#EXTINF:6.0,",
          "/seg0.ts",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/html-seg.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(
        [
          "#EXTM3U",
          '#EXT-X-KEY:METHOD=AES-128,URI="/storage/enc.key"',
          "#EXTINF:6.0,",
          "/html-seg",
        ].join("\n")
      );
      return;
    }
    if (req.url === "/html-seg") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<html>Blocked</html>");
      return;
    }
    if (req.url === "/unencrypted-garbage.m3u8") {
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
      res.end(["#EXTM3U", "#EXTINF:6.0,", "/seg0.ts"].join("\n"));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });

  try {
    // Valid AES-128 master -> variant -> relative key -> encrypted segment
    const valid = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/master.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(valid.playable, true);
    assert.equal(valid.directPlaybackSupported, true);
    assert.equal(valid.quality, "720p");
    // Ensure raw key bytes are never serialized into outcome
    assert.equal(
      JSON.stringify(valid).includes(rawKey.toString("hex")),
      false
    );

    // Invalid AES-128 key (HTML) -> rejected
    const badKey = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/bad-key.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(badKey.playable, false);

    // Mixed AES-128 + SAMPLE-AES DRM -> rejected
    const drm = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/multi-key-drm.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(drm.playable, false);

    // AES-128 playlist whose segment returns HTML -> rejected
    const htmlSeg = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/html-seg.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(htmlSeg.playable, false);

    // Valid AES-128 binary ciphertext disguised with Content-Type: text/html -> accepted
    const disguised = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/disguised-ct.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(disguised.playable, true);

    // Unencrypted playlist with non-TS bytes -> still rejected by sniffMediaSegment
    const unencryptedGarbage = await validateSourceCandidate(
      {
        providerId: "vixsrc",
        providerName: "VixSrc",
        url: `${origin}/unencrypted-garbage.m3u8`,
        format: "hls",
      },
      testSafeReq
    );
    assert.equal(unencryptedGarbage.playable, false);
  } finally {
    server.close();
  }
});

test("VidLink provider: extracts prioritized MP4/HLS streams and Arabic/English captions", async () => {
  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/api/enc-vidlink?text=42009") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ result: "enc42009" }));
      return;
    }
    if (req.url === "/api/b/tv/enc42009/1/1?multiLang=0") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          stream: {
            qualities: {
              "720": {
                type: "mp4",
                url: "https://cdn.example.com/720.mp4",
                codecName: "hevc",
              },
              "1080": {
                type: "mp4",
                url: "https://cdn.example.com/1080.mp4",
                codecName: "h264",
                requiresProxy: true,
              },
              "2160": {
                type: "mp4",
                url: "https://cdn.example.com/2160.mp4",
                codecName: "h264",
              },
            },
            captions: [
              {
                url: "https://subs.example.com/fr.srt",
                language: "Français",
                type: "srt",
              },
              {
                url: "https://subs.example.com/ar.srt",
                language: "اَلْعَرَبِيَّةُ",
                type: "srt",
              },
              {
                url: "https://subs.example.com/en.srt",
                language: "English",
                type: "srt",
              },
            ],
          },
        })
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });
  const provider = createVidLinkProvider(origin, origin);

  try {
    const res = await provider.extract(
      { type: "tv", tmdbId: "42009", season: 1, episode: 1 },
      { safeRequest: testSafeReq, signal: new AbortController().signal }
    );
    assert.equal(res.streams.length, 2);
    assert.equal(res.streams[0].quality, "1080p");
    assert.equal(res.streams[0].url, "https://cdn.example.com/1080.mp4");
    assert.equal(res.streams[0].requiresServerHeaders, true);
    assert.deepEqual(
      res.subtitles?.map((s) => s.language),
      ["ar", "en", "fr"]
    );
  } finally {
    server.close();
  }
});

test("Validator: rejects HTTP 428 MP4 streams and accepts valid CORS MP4 streams", async () => {
  const mp4Header = Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from("ftypisom", "latin1"),
    Buffer.alloc(32, 0),
  ]);

  const { server, origin } = await startTestServer((req, res) => {
    if (req.url === "/blocked.mp4") {
      res.writeHead(428, { "Content-Type": "text/html" });
      res.end("428 Forbidden");
      return;
    }
    if (req.url === "/valid.mp4") {
      res.writeHead(206, {
        "Content-Type": "video/mp4",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(mp4Header);
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const testSafeReq = createSafeRequest({
    testAllowOrigins: new Set([origin]),
  });

  try {
    const rejected = await validateSourceCandidate(
      {
        providerId: "vidlink",
        providerName: "VidLink",
        url: `${origin}/blocked.mp4`,
        format: "mp4",
        quality: "1080p",
      },
      testSafeReq
    );
    assert.equal(rejected.playable, false);
    assert.equal(rejected.directPlaybackSupported, false);
    assert.ok(rejected.note?.includes("HTTP 428"));

    const accepted = await validateSourceCandidate(
      {
        providerId: "custom",
        providerName: "Custom",
        url: `${origin}/valid.mp4`,
        format: "mp4",
        quality: "1080p",
      },
      testSafeReq
    );
    assert.equal(accepted.playable, true);
    assert.equal(accepted.directPlaybackSupported, true);
  } finally {
    server.close();
  }
});

test("TMDB fetchTMDB: retries transient UND_ERR_SOCKET once and does not retry HTTP 404", async () => {
  const originalFetch = globalThis.fetch;
  let attempts = 0;

  try {
    globalThis.fetch = (async () => {
      attempts++;
      if (attempts === 1) {
        const cause = Object.assign(new Error("other side closed"), {
          code: "UND_ERR_SOCKET",
        });
        throw Object.assign(new TypeError("fetch failed"), { cause });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const okRes = await fetchTMDB("/movie/299534");
    assert.deepEqual(okRes, { ok: true });
    assert.equal(attempts, 2);

    attempts = 0;
    globalThis.fetch = (async () => {
      attempts++;
      return new Response("Not Found", { status: 404, statusText: "Not Found" });
    }) as typeof fetch;

    await assert.rejects(() => fetchTMDB("/movie/0"), /404/);
    assert.equal(attempts, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Health diagnostics: stores sanitized lastError and clears on recovery", () => {
  resetHealthForTest();
  recordServerOutcome(
    "vixsrc",
    "failed",
    120,
    Date.now(),
    new Error("VixSrc API returned HTTP 403 for https://secret.example.com/?token=abc")
  );
  const failedSnap = getProviderHealthSnapshot("vixsrc", "VixSrc", "enabled");
  assert.ok(failedSnap.lastError?.includes("HTTP 403"));
  assert.equal(failedSnap.lastError?.includes("abc"), false);

  recordServerOutcome("vixsrc", "found", 90);
  const okSnap = getProviderHealthSnapshot("vixsrc", "VixSrc", "enabled");
  assert.equal(okSnap.lastError, undefined);
  resetHealthForTest();
});
