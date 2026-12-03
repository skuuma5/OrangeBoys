import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Content } from "@/types";
import {
  dedupeWatchlistItems,
  getWatchlistContentKey,
  groupWatchlistByStatus,
  pickRandomRecommendations,
  upsertWatchlistItemInState,
} from "../../../lib/watchlist-recommendations";
import {
  WATCHLIST_CATEGORIES,
  normalizeWatchlistStatus,
} from "../../../lib/watchlist-status";

function makeItem(
  id: string,
  type: "movie" | "series" | "anime",
  watchStatus?: Content["watchStatus"]
): Content {
  return {
    id,
    type,
    title: `${type}-${id}`,
    description: "Sample overview",
    releaseDate: "2026",
    rating: 8.2,
    genres: ["Action"],
    backdropUrl: `https://example.com/${type}/${id}/backdrop.jpg`,
    posterUrl: `https://example.com/${type}/${id}/poster.jpg`,
    watchStatus,
  };
}

test("pickRandomRecommendations mixes movies/series/anime and excludes saved items without duplicates", () => {
  const movies = [makeItem("1", "movie"), makeItem("2", "movie"), makeItem("1", "movie")];
  const series = [makeItem("1", "series"), makeItem("3", "series")];
  const anime = [makeItem("4", "anime"), makeItem("5", "anime")];

  const excluded = new Set<string>(["movie:2", "anime:4"]);
  const picked = pickRandomRecommendations([movies, series, anime], excluded, 7);

  const keys = picked.map((item) => getWatchlistContentKey(item));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.includes("movie:2"), false);
  assert.equal(keys.includes("anime:4"), false);
  assert.deepEqual(
    new Set(keys),
    new Set(["movie:1", "series:1", "series:3", "anime:5"])
  );
});

test("Watchlist status normalization, deduplication, and category moves prevent duplicates", () => {
  assert.equal(WATCHLIST_CATEGORIES.length, 4);
  assert.equal(normalizeWatchlistStatus("WATCHING_NOW"), "WATCHING_NOW");
  assert.equal(normalizeWatchlistStatus("INVALID"), "WANT_TO_WATCH");
  assert.equal(normalizeWatchlistStatus(undefined), "WANT_TO_WATCH");

  const initial = dedupeWatchlistItems([
    makeItem("100", "movie", "WANT_TO_WATCH"),
    makeItem("100", "movie", "WATCHING_NOW"),
    makeItem("200", "series", "WATCH_LATER"),
  ]);
  assert.equal(initial.length, 2);

  // Move movie:100 from WANT_TO_WATCH -> WATCHING_NOW
  const moved = upsertWatchlistItemInState(
    initial,
    initial[0],
    "WATCHING_NOW"
  );
  assert.equal(moved.length, 2);

  const grouped = groupWatchlistByStatus(moved);
  assert.equal(grouped.WATCHING_NOW.length, 1);
  assert.equal(grouped.WATCHING_NOW[0].id, "100");
  assert.equal(grouped.WANT_TO_WATCH.length, 0);
  assert.equal(grouped.WATCH_LATER.length, 1);
  assert.equal(grouped.CONTINUE_LATER.length, 0);
});

test("Watch-status UI wiring: details dropdown, quick-add cards, and 4-category My List", () => {
  const pageSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/watchlist/page.tsx"),
    "utf8"
  );
  const myListBtnSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/my-list-button.tsx"),
    "utf8"
  );
  const recSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/watchlist-empty-recommendations.tsx"),
    "utf8"
  );
  const cardSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/content-card.tsx"),
    "utf8"
  );
  const quickAddSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/quick-add-button.tsx"),
    "utf8"
  );
  const dropdownSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/watch-status-dropdown.tsx"),
    "utf8"
  );

  const statusSrc = fs.readFileSync(
    path.resolve(process.cwd(), "lib/watchlist-status.ts"),
    "utf8"
  );

  assert.equal(/[\u0600-\u06FF]/.test(statusSrc), false);
  assert.equal(/[\u0600-\u06FF]/.test(dropdownSrc), false);
  assert.equal(/[\u0600-\u06FF]/.test(recSrc), false);

  assert.ok(pageSrc.includes('export const dynamic = "force-dynamic"'));
  assert.ok(pageSrc.includes("<WatchlistEmptyRecommendations"));

  assert.ok(myListBtnSrc.includes("<WatchStatusDropdown"));
  assert.ok(quickAddSrc.includes('"WANT_TO_WATCH"'));
  assert.ok(dropdownSrc.includes("WATCHLIST_CATEGORIES"));

  assert.ok(recSrc.includes("Pick something for your list"));
  assert.ok(recSrc.includes("Your List is Empty"));
  assert.ok(recSrc.includes("<WatchlistCoverflow"));
  assert.ok(recSrc.includes("<CustomSelect"));
  assert.ok(recSrc.includes("hideAddAction"));
  assert.ok(recSrc.includes("onStatusChange={handleStatusChange}"));

  assert.ok(cardSrc.includes("<QuickAddButton"));
  assert.ok(cardSrc.includes("<WatchStatusDropdown"));
  assert.ok(cardSrc.includes("!hideAddAction"));
});
