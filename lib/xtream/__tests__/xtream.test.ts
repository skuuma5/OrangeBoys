import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptSecret,
  encryptSecret,
  signSegmentToken,
  verifySegmentToken,
  XtreamConfigError,
} from "@/lib/xtream/crypto";
import { guardXtreamUrl, isIpBlocked } from "@/lib/xtream/ssrf";
import { isValidM3u8Playlist, rewriteXtreamM3u8 } from "@/lib/xtream/m3u8";
import { decodeXtreamText } from "@/lib/xtream/client";

const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

test("encryptSecret and decryptSecret round-trip with dedicated XTREAM_ENCRYPTION_KEY", () => {
  const prev = process.env.XTREAM_ENCRYPTION_KEY;
  process.env.XTREAM_ENCRYPTION_KEY = TEST_KEY;
  try {
    const cipher = encryptSecret("super-secret-pass");
    assert.ok(cipher.startsWith("v1:"));
    assert.equal(decryptSecret(cipher), "super-secret-pass");
  } finally {
    if (prev === undefined) delete process.env.XTREAM_ENCRYPTION_KEY;
    else process.env.XTREAM_ENCRYPTION_KEY = prev;
  }
});

test("encryptSecret fails closed when XTREAM_ENCRYPTION_KEY is missing", () => {
  const prev = process.env.XTREAM_ENCRYPTION_KEY;
  delete process.env.XTREAM_ENCRYPTION_KEY;
  try {
    assert.throws(() => encryptSecret("abc"), XtreamConfigError);
  } finally {
    if (prev !== undefined) process.env.XTREAM_ENCRYPTION_KEY = prev;
  }
});

test("signSegmentToken and verifySegmentToken enforce channel/provider binding and expiry", () => {
  const token = signSegmentToken(
    {
      channelId: "ch-1",
      providerId: "prov-1",
      url: "https://cdn.example.com/live/101.ts",
      ttlSeconds: 60,
    },
    TEST_KEY
  );

  const valid = verifySegmentToken(
    token,
    { channelId: "ch-1", providerId: "prov-1" },
    TEST_KEY
  );
  assert.ok(valid);
  assert.equal(valid.url, "https://cdn.example.com/live/101.ts");

  assert.equal(
    verifySegmentToken(token, { channelId: "ch-2", providerId: "prov-1" }, TEST_KEY),
    null
  );
  assert.equal(
    verifySegmentToken(token, { channelId: "ch-1", providerId: "prov-2" }, TEST_KEY),
    null
  );

  const expired = signSegmentToken(
    {
      channelId: "ch-1",
      providerId: "prov-1",
      url: "https://cdn.example.com/live/101.ts",
      ttlSeconds: -10,
    },
    TEST_KEY
  );
  assert.equal(
    verifySegmentToken(expired, { channelId: "ch-1", providerId: "prov-1" }, TEST_KEY),
    null
  );
});

test("SSRF guard blocks metadata & loopback always, allows private LAN only when enabled", () => {
  assert.equal(isIpBlocked("169.254.169.254", true), true);
  assert.equal(isIpBlocked("127.0.0.1", true), true);
  assert.equal(isIpBlocked("192.168.1.50", false), true);
  assert.equal(isIpBlocked("192.168.1.50", true), false);
  assert.equal(isIpBlocked("8.8.8.8", false), false);

  assert.throws(() => guardXtreamUrl("http://169.254.169.254/latest/meta-data", { allowPrivateNetwork: true }));
  assert.throws(() => guardXtreamUrl("http://localhost:8080"));
  assert.throws(() => guardXtreamUrl("http://user:pass@example.com"));
  assert.throws(() => guardXtreamUrl("http://10.0.0.5:8080", { allowPrivateNetwork: false }));
  assert.ok(guardXtreamUrl("http://10.0.0.5:8080", { allowPrivateNetwork: true }));
});

test("rewriteXtreamM3u8 validates #EXTM3U and rewrites keys, maps, variants, and relative segments", () => {
  const prev = process.env.XTREAM_ENCRYPTION_KEY;
  process.env.XTREAM_ENCRYPTION_KEY = TEST_KEY;
  try {
    assert.equal(isValidM3u8Playlist("<html>404</html>"), false);
    const playlist = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      '#EXT-X-KEY:METHOD=AES-128,URI="keys/enc.key"',
      '#EXT-X-MAP:URI="init.mp4"',
      "#EXTINF:4.0,",
      "seg-001.ts",
    ].join("\n");

    assert.equal(isValidM3u8Playlist(playlist), true);

    const rewritten = rewriteXtreamM3u8(
      playlist,
      "https://edge.provider.com/hls/ch1/index.m3u8",
      { channelId: "ch-1", providerId: "prov-1" }
    );

    assert.ok(!rewritten.includes("edge.provider.com"));
    assert.ok(rewritten.includes("/api/live-tv/segment?token="));
    assert.ok(rewritten.includes("channelId=ch-1"));
  } finally {
    if (prev === undefined) delete process.env.XTREAM_ENCRYPTION_KEY;
    else process.env.XTREAM_ENCRYPTION_KEY = prev;
  }
});

test("decodeXtreamText decodes Base64 UTF-8 and preserves plain text", () => {
  const encoded = Buffer.from("Champions League Live", "utf8").toString("base64");
  assert.equal(decodeXtreamText(encoded), "Champions League Live");
  assert.equal(decodeXtreamText("News"), "News");
  assert.equal(decodeXtreamText(null), "");
});
