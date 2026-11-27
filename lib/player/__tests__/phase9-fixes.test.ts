import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { selectComingSoonItems } from "../../../lib/tmdb";
import { fetchOpenSubtitles } from "../subtitles/opensubtitles";
import type { SafeRequestFn } from "../types";

test("Phase 9: OpenSubtitles merges Arabic and other languages without overwriting Arabic", async () => {
  const prevKey = process.env.OPENSUBTITLES_API_KEY;
  try {
    process.env.OPENSUBTITLES_API_KEY = "test-key";

    const mockSafeReq: SafeRequestFn = async (url) => {
      const langs = new URL(url).searchParams.get("languages");
      const data =
        langs === "ar"
          ? [
              {
                attributes: {
                  language: "ar",
                  files: [{ file_id: 7001, file_name: "ar.srt" }],
                },
              },
            ]
          : [
              {
                attributes: {
                  language: "en",
                  files: [{ file_id: 7002, file_name: "en.srt" }],
                },
              },
              {
                attributes: {
                  language: "it",
                  files: [{ file_id: 7003, file_name: "it.srt" }],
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

    const tracks = await fetchOpenSubtitles(
      { type: "movie", tmdbId: "888550" },
      mockSafeReq
    );
    assert.deepEqual(
      tracks.map((t) => t.language),
      ["ar", "en", "it"]
    );
    assert.equal(tracks[0].label, "العربية (Arabic)");
  } finally {
    if (prevKey !== undefined) process.env.OPENSUBTITLES_API_KEY = prevKey;
    else delete process.env.OPENSUBTITLES_API_KEY;
  }
});

test("Phase 9: Detail pages have old Back-to-category button removed", () => {
  const detailPages = [
    "app/movie/[id]/page.tsx",
    "app/series/[id]/page.tsx",
    "app/anime/[id]/page.tsx",
  ];
  for (const rel of detailPages) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(
      src.includes("top-24 z-20 flex h-12 w-12"),
      false,
      `${rel} should not have the old floating back button`
    );
  }
});

test("Phase 9: UpcomingSection uses landscape cards with centered green COMING SOON badge and edge padding", () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), "components/upcoming-section.tsx"),
    "utf8"
  );
  assert.ok(src.includes("aspect-video"));
  assert.ok(src.includes("COMING SOON"));
  assert.ok(src.includes("bg-[#49a326]"));
  assert.ok(src.includes("rounded-t-lg"));
  assert.ok(src.includes("px-5"));
});

test("Phase 9: CatalogHero titles, bottom fade, and Year filter wiring", () => {
  const moviesSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/movies/page.tsx"),
    "utf8"
  );
  const seriesSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/series/page.tsx"),
    "utf8"
  );
  const animeSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/anime/page.tsx"),
    "utf8"
  );
  const filtersSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/catalog-filters.tsx"),
    "utf8"
  );
  const catalogApiSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/api/catalog/route.ts"),
    "utf8"
  );
  const gridSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/content-grid.tsx"),
    "utf8"
  );

  assert.ok(moviesSrc.includes('<CatalogHero title="Movies"'));
  assert.ok(seriesSrc.includes('<CatalogHero title="Shows"'));
  assert.ok(animeSrc.includes('<CatalogHero title="Anime"'));
  assert.ok(filtersSrc.includes("Filter by year"));
  assert.ok(catalogApiSrc.includes('searchParams.get("year")'));
  assert.ok(gridSrc.includes('params.set("year", year)'));
});

test("Phase 9: selectComingSoonItems excludes Upcoming IDs, filters past dates, and sorts closest first", () => {
  const candidates = [
    { id: "1", fullReleaseDate: "2026-12-20", releaseDate: "2026" }, // in Upcoming -> excluded
    { id: "2", fullReleaseDate: "2026-10-01", releaseDate: "2026" }, // past -> excluded
    { id: "3", fullReleaseDate: "2026-12-15", releaseDate: "2026" },
    { id: "4", fullReleaseDate: "2026-12-02", releaseDate: "2026" },
    { id: "4", fullReleaseDate: "2026-12-02", releaseDate: "2026" }, // duplicate -> deduped
  ];
  const result = selectComingSoonItems(candidates, new Set(["1"]), "2026-11-27");
  assert.deepEqual(
    result.map((x) => x.id),
    ["4", "3"]
  );
});
