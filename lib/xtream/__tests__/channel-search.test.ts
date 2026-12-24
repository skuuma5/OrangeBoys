import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeSearchText,
  searchAndRankChannels,
  tokenizeSearchQuery,
} from "@/lib/xtream/channel-search";

const SAMPLE_CHANNELS = [
  { id: "1", channelNumber: 1, name: "CA - CBC NEWS TORONTO FHD", categoryId: "news" },
  { id: "2", channelNumber: 2, name: "CA - MUCH MUSIC SD", categoryId: "music" },
  { id: "3", channelNumber: 3, name: "FR - TÉLÉ-QUÉBEC HD", categoryId: "french" },
  { id: "4", channelNumber: 4, name: "QUÉBEC", categoryId: "french" },
  { id: "5", channelNumber: 104, name: "US - HBO EAST FHD", categoryId: "movies" },
  { id: "6", channelNumber: 401, name: "SPORTSNET ONE 4K", categoryId: "sports" },
  { id: "7", channelNumber: 402, name: "TSN 1", categoryId: "sports" },
  { id: "8", channelNumber: 500, name: "MUSIC CHOICE ROCK", categoryId: "music" },
];

test("normalizeSearchText strips accents, case, and punctuation", () => {
  assert.equal(normalizeSearchText("QUÉBEC"), "quebec");
  assert.equal(normalizeSearchText("CA - MUCH MUSIC SD"), "ca much music sd");
  assert.equal(normalizeSearchText("FR - TÉLÉ-QUÉBEC HD"), "fr tele quebec hd");
  assert.deepEqual(tokenizeSearchQuery("  music   much! "), ["music", "much"]);
});

test("matches any part of channel name despite prefixes and suffixes", () => {
  const res = searchAndRankChannels(SAMPLE_CHANNELS, "cbc");
  assert.equal(res.total, 1);
  assert.equal(res.results[0].id, "1");

  const res2 = searchAndRankChannels(SAMPLE_CHANNELS, "toronto");
  assert.equal(res2.total, 1);
  assert.equal(res2.results[0].id, "1");
});

test("ignores upper/lower case, accents, and punctuation", () => {
  const res = searchAndRankChannels(SAMPLE_CHANNELS, "quebec");
  assert.equal(res.total, 2);
  // Exact match "QUÉBEC" should rank first above "FR - TÉLÉ-QUÉBEC HD"
  assert.equal(res.results[0].id, "4");
  assert.equal(res.results[1].id, "3");
});

test("matches multiple words in any order", () => {
  const res = searchAndRankChannels(SAMPLE_CHANNELS, "music much");
  assert.equal(res.total, 1);
  assert.equal(res.results[0].id, "2");
});

test("matches channel number (exact and partial) and ranks exact number first", () => {
  const res = searchAndRankChannels(SAMPLE_CHANNELS, "4");
  assert.ok(res.total >= 2);
  assert.equal(res.results[0].id, "4"); // channelNumber 4 exact match first

  const res104 = searchAndRankChannels(SAMPLE_CHANNELS, "104");
  assert.equal(res104.total, 1);
  assert.equal(res104.results[0].id, "5");
});

test("limits results while reporting total matching count and stays fast with 10,000 channels", () => {
  const many = Array.from({ length: 10_000 }, (_, i) => ({
    id: `ch-${i}`,
    channelNumber: i + 1,
    name: i % 50 === 0 ? `CA - SPORTS CHANNEL ${i} FHD` : `GENERAL CHANNEL ${i}`,
  }));

  const t0 = performance.now();
  const res = searchAndRankChannels(many, "sports channel", { limit: 40 });
  const elapsedMs = performance.now() - t0;

  assert.equal(res.results.length, 40);
  assert.equal(res.total, 200);
  assert.ok(elapsedMs < 250, `Expected search over 10,000 channels to be fast, took ${elapsedMs.toFixed(1)}ms`);
});
