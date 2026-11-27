import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { getSafeBackFallback } from "../../../lib/navigation";
import { fetchOpenSubtitles } from "../subtitles/opensubtitles";
import type { SafeRequestFn } from "../types";

test("OpenSubtitles dedicated Arabic query preserves Arabic track even when multi-language results lack it", async () => {
  const prevKey = process.env.OPENSUBTITLES_API_KEY;
  try {
    process.env.OPENSUBTITLES_API_KEY = "test-os-key";

    const mockSafeReq: SafeRequestFn = async (url) => {
      const parsedUrl = new URL(url);
      const langs = parsedUrl.searchParams.get("languages");
      const data =
        langs === "ar"
          ? [
              {
                attributes: {
                  language: "ar",
                  files: [{ file_id: 9001, file_name: "movie.ar.srt" }],
                },
              },
            ]
          : [
              {
                attributes: {
                  language: "en",
                  files: [{ file_id: 9002, file_name: "movie.en.srt" }],
                },
              },
            ];
      return {
        status: 200,
        url,
        headers: { "content-type": "application/json" },
        body: Buffer.from(""),
        text: () => "",
        json: <T>() => ({ data }) as T,
      };
    };

    // Unique TMDB ID so TTL cache from earlier test does not collide
    const tracks = await fetchOpenSubtitles(
      { type: "movie", tmdbId: "999550" },
      mockSafeReq
    );
    assert.equal(tracks.length, 2);
    assert.equal(tracks[0].language, "ar");
    assert.equal(tracks[1].language, "en");
  } finally {
    if (prevKey !== undefined) process.env.OPENSUBTITLES_API_KEY = prevKey;
    else delete process.env.OPENSUBTITLES_API_KEY;
  }
});

test("Safe back fallback routes direct detail/category visits to appropriate section", () => {
  assert.equal(getSafeBackFallback("/movie/550"), "/movies");
  assert.equal(getSafeBackFallback("/series/1399"), "/series");
  assert.equal(getSafeBackFallback("/anime/21"), "/anime");
  assert.equal(getSafeBackFallback("/category/movie/popular"), "/movies");
  assert.equal(getSafeBackFallback("/category/tv/trending"), "/series");
  assert.equal(getSafeBackFallback("/search"), "/");
});

test("OrangeBoys is default player and native <select> elements are replaced with CustomSelect", () => {
  const videoPlayerSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/video-player.tsx"),
    "utf8"
  );
  assert.ok(videoPlayerSrc.includes("useState(canUseOrangePlayer)"));

  const filesWithoutNativeSelect = [
    "components/catalog-filters.tsx",
    "components/season-picker.tsx",
    "components/player/player-episodes-panel.tsx",
    "components/player/player-menus.tsx",
  ];
  for (const rel of filesWithoutNativeSelect) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(
      content.includes("<select"),
      false,
      `${rel} should not contain native <select>`
    );
    assert.ok(
      content.includes("CustomSelect"),
      `${rel} should use CustomSelect`
    );
  }
});

