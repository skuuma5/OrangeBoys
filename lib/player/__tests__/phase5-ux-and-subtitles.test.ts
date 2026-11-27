import assert from "node:assert/strict";
import test from "node:test";
import { aggregateSources, clearAggregatorCacheForTest } from "../engine/aggregator";
import { fetchOpenSubtitles, isOpenSubtitlesConfigured } from "../subtitles/opensubtitles";
import { convertSrtToVtt } from "../subtitles/srt-to-vtt";
import {
  accumulateSeekFeedback,
  attemptAutoplay,
} from "../utils/playback-helpers";
import { findCueAtTime, parseVttCues } from "../utils/vtt-cues";
import type { PlayerProvider, SafeRequestFn } from "../types";

test("Autoplay: succeeds unmuted, falls back to muted, and never fakes playback if both reject", async () => {
  // 1. Unmuted succeeds
  const v1 = {
    muted: false,
    async play() {
      return;
    },
  };
  assert.deepEqual(await attemptAutoplay(v1), {
    started: true,
    mutedFallback: false,
  });

  // 2. Unmuted blocked, muted succeeds
  let attempts = 0;
  const v2 = {
    muted: false,
    async play() {
      attempts++;
      if (attempts === 1) throw new Error("NotAllowedError");
    },
  };
  const r2 = await attemptAutoplay(v2);
  assert.deepEqual(r2, { started: true, mutedFallback: true });
  assert.equal(v2.muted, true);

  // 3. Both blocked -> started: false
  const v3 = {
    muted: false,
    async play() {
      throw new Error("NotAllowedError");
    },
  };
  assert.deepEqual(await attemptAutoplay(v3), {
    started: false,
    mutedFallback: false,
  });
});

test("Seek feedback: accumulates same-direction seeks and resets on direction change", () => {
  let state = accumulateSeekFeedback(null, 10);
  assert.deepEqual(state, { direction: "forward", totalSeconds: 10 });

  state = accumulateSeekFeedback(state, 10);
  assert.deepEqual(state, { direction: "forward", totalSeconds: 20 });

  state = accumulateSeekFeedback(state, -10);
  assert.deepEqual(state, { direction: "back", totalSeconds: 10 });

  state = accumulateSeekFeedback(state, -15);
  assert.deepEqual(state, { direction: "back", totalSeconds: 25 });
});

test("SRT to VTT conversion & dynamic timeline cue lookup (including Arabic RTL and gaps)", () => {
  const srt = [
    "1",
    "00:00:02,000 --> 00:00:05,500",
    "First line of dialogue.",
    "",
    "2",
    "00:00:10,000 --> 00:00:14,000",
    "مرحباً بكم في العرض",
  ].join("\n");

  const vtt = convertSrtToVtt(srt);
  assert.ok(vtt.startsWith("WEBVTT"));
  assert.ok(vtt.includes("00:00:02.000 --> 00:00:05.500"));

  const cues = parseVttCues(vtt);
  assert.equal(cues.length, 2);
  assert.equal(findCueAtTime(cues, 0.5), null); // before first cue
  assert.equal(findCueAtTime(cues, 3.0), "First line of dialogue.");
  assert.equal(findCueAtTime(cues, 7.0), null); // gap between cues
  assert.equal(findCueAtTime(cues, 12.0), "مرحباً بكم في العرض");
});

test("OpenSubtitles provider: disabled when key missing, returns multi-language tracks when configured", async () => {
  const prevKey = process.env.OPENSUBTITLES_API_KEY;
  try {
    delete process.env.OPENSUBTITLES_API_KEY;
    assert.equal(isOpenSubtitlesConfigured(), false);
    assert.deepEqual(
      await fetchOpenSubtitles({ type: "movie", tmdbId: "550" }),
      []
    );

    process.env.OPENSUBTITLES_API_KEY = "test-os-key";
    const mockSafeReq: SafeRequestFn = async () => ({
      status: 200,
      url: "https://api.opensubtitles.com/api/v1/subtitles",
      headers: { "content-type": "application/json" },
      body: Buffer.from(""),
      text: () => "",
      json: <T>() =>
        ({
          data: [
            {
              attributes: {
                language: "ar",
                files: [{ file_id: 1001, file_name: "ar.srt" }],
              },
            },
            {
              attributes: {
                language: "en",
                files: [{ file_id: 1002, file_name: "en.srt" }],
              },
            },
          ],
        }) as T,
    });

    const tracks = await fetchOpenSubtitles(
      { type: "tv", tmdbId: "1399", season: 1, episode: 1 },
      mockSafeReq
    );
    assert.equal(tracks.length, 2);
    assert.equal(tracks[0].language, "ar");
    assert.ok(tracks[0].label?.includes("العربية"));
    assert.equal(
      tracks[0].url,
      "/api/player/subtitle?provider=opensubtitles&fileId=1001"
    );

    // Aggregator returns subtitles even when video providers return 0 streams
    clearAggregatorCacheForTest();
    const emptyVideoProvider: PlayerProvider = {
      id: "empty-vid",
      name: "Empty",
      status: "enabled",
      supportedTypes: ["movie"],
      supportsMovies: true,
      supportsTV: false,
      timeoutMs: 1000,
      async extract() {
        return { streams: [] };
      },
    };
    const agg = await aggregateSources(
      { type: "movie", tmdbId: "550" },
      { providers: [emptyVideoProvider], safeReq: mockSafeReq, bypassCache: true }
    );
    assert.equal(agg.sources.length, 0);
    assert.equal(agg.subtitles.length, 2);
  } finally {
    if (prevKey !== undefined) process.env.OPENSUBTITLES_API_KEY = prevKey;
    else delete process.env.OPENSUBTITLES_API_KEY;
  }
});
