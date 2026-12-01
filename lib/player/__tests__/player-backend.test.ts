import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import {
  createPlayerBackendServer,
  verifyBackendSecret,
} from "../../../player-backend/server";
import {
  RemoteBackendError,
  fetchProvidersFromRemoteBackend,
  fetchSourcesFromRemoteBackend,
  getRemoteBackendConfig,
} from "../engine/remote-backend";
import type { AggregationResponse, MediaQuery } from "../types";

async function startBackend(
  options: Parameters<typeof createPlayerBackendServer>[0]
): Promise<{ server: http.Server; origin: string }> {
  const server = createPlayerBackendServer(options);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  return { server, origin: `http://127.0.0.1:${port}` };
}

const TEST_SECRET = "test-player-backend-secret-0123456789";

test("Backend auth: verifyBackendSecret handles valid, wrong, mismatched length, and missing headers", () => {
  assert.equal(verifyBackendSecret(TEST_SECRET, TEST_SECRET), true);
  assert.equal(verifyBackendSecret("wrong-secret-same-len-0123456789000", TEST_SECRET), false);
  assert.equal(verifyBackendSecret("short", TEST_SECRET), false);
  assert.equal(verifyBackendSecret(undefined, TEST_SECRET), false);
  assert.equal(verifyBackendSecret("", TEST_SECRET), false);
});

test("Standalone backend: /health succeeds without exposing secrets and rejects non-GET", async () => {
  const { server, origin } = await startBackend({ secret: TEST_SECRET });
  try {
    const res = await fetch(`${origin}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.status, "ok");
    assert.equal(body.service, "orangeboys-player-backend");
    assert.equal(typeof body.uptimeSeconds, "number");
    assert.equal(JSON.stringify(body).includes(TEST_SECRET), false);

    const postRes = await fetch(`${origin}/health`, { method: "POST" });
    assert.equal(postRes.status, 405);
  } finally {
    server.close();
  }
});

test("Standalone backend: /sources enforces secret, validates queries, and preserves AggregationResponse", async () => {
  const seenQueries: MediaQuery[] = [];

  const mockAggregate = async (query: MediaQuery): Promise<AggregationResponse> => {
    seenQueries.push(query);
    return {
      mediaKey:
        query.type === "tv"
          ? `tv:${query.tmdbId}:${query.season}:${query.episode}`
          : `movie:${query.tmdbId}`,
      sources: [
        {
          id: "abc123456789",
          providerId: "vixsrc",
          providerName: "VixSrc",
          url: "https://vixsrc.to/playlist/100?token=tok&expires=1999999999&lang=en",
          format: "hls",
          quality: "720p",
          latencyMs: 120,
          playable: true,
          directPlaybackSupported: true,
          subtitles: [],
          audioTracks: [],
          reportToken: "mock-token.sig",
          score: 1265,
        },
      ],
      subtitles: [
        {
          language: "ar",
          label: "العربية (Arabic)",
          url: "/api/player/subtitle?provider=opensubtitles&fileId=12345",
          format: "vtt",
        },
      ],
      providersChecked: 2,
      providersFailed: 0,
      cached: false,
    };
  };

  const { server, origin } = await startBackend({
    secret: TEST_SECRET,
    aggregateFn: mockAggregate,
  });

  try {
    // Unauthorized: missing header
    const unauthMissing = await fetch(`${origin}/sources?type=movie&tmdbId=550`);
    assert.equal(unauthMissing.status, 401);

    // Unauthorized: wrong secret
    const unauthWrong = await fetch(`${origin}/sources?type=movie&tmdbId=550`, {
      headers: { "x-player-backend-secret": "wrong" },
    });
    assert.equal(unauthWrong.status, 401);

    // Invalid media queries (authenticated)
    const badType = await fetch(`${origin}/sources?type=anime&tmdbId=550`, {
      headers: { "x-player-backend-secret": TEST_SECRET },
    });
    assert.equal(badType.status, 400);

    const badId = await fetch(`${origin}/sources?type=movie&tmdbId=abc`, {
      headers: { "x-player-backend-secret": TEST_SECRET },
    });
    assert.equal(badId.status, 400);

    const tvMissingEp = await fetch(`${origin}/sources?type=tv&tmdbId=42009`, {
      headers: { "x-player-backend-secret": TEST_SECRET },
    });
    assert.equal(tvMissingEp.status, 400);

    // Authorized movie query via remote-backend client
    const cfg = getRemoteBackendConfig({
      PLAYER_BACKEND_URL: origin,
      PLAYER_BACKEND_SECRET: TEST_SECRET,
    });
    assert.equal(cfg.enabled, true);
    if (!cfg.enabled) throw new Error("Expected enabled config");

    const movieRes = await fetchSourcesFromRemoteBackend(
      { type: "movie", tmdbId: "299534" },
      cfg
    );
    assert.equal(movieRes.mediaKey, "movie:299534");
    assert.equal(movieRes.sources.length, 1);
    assert.equal(movieRes.sources[0].playable, true);
    assert.equal(movieRes.sources[0].reportToken, "mock-token.sig");
    assert.equal(
      movieRes.subtitles[0].url,
      "/api/player/subtitle?provider=opensubtitles&fileId=12345"
    );

    // Authorized TV episode query
    const tvRes = await fetchSourcesFromRemoteBackend(
      { type: "tv", tmdbId: "42009", season: 1, episode: 2 },
      cfg
    );
    assert.equal(tvRes.mediaKey, "tv:42009:1:2");
    assert.deepEqual(seenQueries, [
      { type: "movie", tmdbId: "299534", season: undefined, episode: undefined },
      { type: "tv", tmdbId: "42009", season: 1, episode: 2 },
    ]);

    // /providers auth & response
    const unauthProv = await fetch(`${origin}/providers`);
    assert.equal(unauthProv.status, 401);
    const provRes = await fetchProvidersFromRemoteBackend(cfg);
    assert.equal(Array.isArray(provRes.providers), true);
  } finally {
    server.close();
  }
});

test("Standalone backend: fails closed with 503 when PLAYER_BACKEND_SECRET is unset", async () => {
  const prev = process.env.PLAYER_BACKEND_SECRET;
  delete process.env.PLAYER_BACKEND_SECRET;
  const { server, origin } = await startBackend({ secret: "" });
  try {
    const res = await fetch(`${origin}/sources?type=movie&tmdbId=550`, {
      headers: { "x-player-backend-secret": TEST_SECRET },
    });
    assert.equal(res.status, 503);
  } finally {
    if (prev !== undefined) process.env.PLAYER_BACKEND_SECRET = prev;
    server.close();
  }
});

test("Remote backend client: handles missing secret, timeouts (504), and upstream errors (502)", async () => {
  assert.deepEqual(getRemoteBackendConfig({}), { enabled: false });

  assert.throws(
    () => getRemoteBackendConfig({ PLAYER_BACKEND_URL: "https://render.example.com" }),
    (err: unknown) => err instanceof RemoteBackendError && err.status === 503
  );

  // Slow backend -> 504 timeout
  const { server: slowServer, origin: slowOrigin } = await startBackend({
    secret: TEST_SECRET,
    aggregateFn: async () =>
      await new Promise((resolve) =>
        setTimeout(
          () =>
            resolve({
              mediaKey: "movie:1",
              sources: [],
              subtitles: [],
              providersChecked: 0,
              providersFailed: 0,
              cached: false,
            }),
          500
        )
      ),
  });

  try {
    await assert.rejects(
      () =>
        fetchSourcesFromRemoteBackend(
          { type: "movie", tmdbId: "1" },
          { enabled: true, baseUrl: slowOrigin, secret: TEST_SECRET },
          50
        ),
      (err: unknown) => err instanceof RemoteBackendError && err.status === 504
    );

    // Wrong secret -> 502 without leaking secret
    await assert.rejects(
      () =>
        fetchSourcesFromRemoteBackend(
          { type: "movie", tmdbId: "1" },
          { enabled: true, baseUrl: slowOrigin, secret: "bad-secret-value" },
          2000
        ),
      (err: unknown) =>
        err instanceof RemoteBackendError &&
        err.status === 502 &&
        !err.message.includes("bad-secret-value")
    );
  } finally {
    slowServer.close();
  }

  // Unreachable port -> 502
  await assert.rejects(
    () =>
      fetchSourcesFromRemoteBackend(
        { type: "movie", tmdbId: "1" },
        { enabled: true, baseUrl: "http://127.0.0.1:1", secret: TEST_SECRET },
        1000
      ),
    (err: unknown) => err instanceof RemoteBackendError && err.status === 502
  );
});
