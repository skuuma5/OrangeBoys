import assert from "node:assert/strict";
import test from "node:test";
import type { MockSeason } from "../../../components/player/player-types";
import {
  findNextEpisodeInSeasons,
  mapTmdbSeasonEpisodes,
} from "../utils/episodes";
import { findCueAtTime, parseVttCues } from "../utils/vtt-cues";

test("Subtitle cue synchronization: boundary transitions, end disappearance, seeking, and delayMs", () => {
  const vtt = [
    "WEBVTT",
    "",
    "00:00:02.000 --> 00:00:05.000",
    "Line one",
    "",
    "00:00:05.000 --> 00:00:08.000",
    "Line two",
    "",
    "00:00:12.000 --> 00:00:15.000",
    "Line three",
  ].join("\n");

  const cues = parseVttCues(vtt);
  assert.equal(cues.length, 3);

  // Cue 1 active, then switches cleanly at boundary
  assert.equal(findCueAtTime(cues, 1.99), null);
  assert.equal(findCueAtTime(cues, 2.0), "Line one");
  assert.equal(findCueAtTime(cues, 4.999), "Line one");
  assert.equal(findCueAtTime(cues, 5.0), "Line two");

  // Disappears at exact cue end timestamp
  assert.equal(findCueAtTime(cues, 8.0), null);

  // Seeking into gap vs into cue
  assert.equal(findCueAtTime(cues, 10.0), null);
  assert.equal(findCueAtTime(cues, 13.5), "Line three");
  assert.equal(findCueAtTime(cues, 15.0), null);

  // delayMs offset shifts lookup time (currentTime - delayMs / 1000)
  const delayMs = 2000; // +2s delay -> at t=14s, effective sub time is 12s -> "Line three"
  assert.equal(findCueAtTime(cues, 14.0 - delayMs / 1000), "Line three");
  assert.equal(findCueAtTime(cues, 17.0 - delayMs / 1000), null);
});

test("TMDB season episode mapping maps runtime, still_path, and fallbacks", () => {
  const mapped = mapTmdbSeasonEpisodes(2, [
    {
      episode_number: 2,
      season_number: 2,
      name: "The Night Lands",
      runtime: 54,
      still_path: "/night.jpg",
    },
    {
      episode_number: 1,
      name: "",
      runtime: null,
      still_path: null,
    },
  ]);

  assert.equal(mapped.length, 2);
  assert.deepEqual(mapped[0], {
    seasonNumber: 2,
    episodeNumber: 1,
    title: "Episode 1",
    durationSeconds: 2700,
    thumbnailUrl: "",
  });
  assert.deepEqual(mapped[1], {
    seasonNumber: 2,
    episodeNumber: 2,
    title: "The Night Lands",
    durationSeconds: 3240,
    thumbnailUrl: "https://image.tmdb.org/t/p/w300/night.jpg",
  });
});

test("Next episode calculation: mid-season, season boundary crossing, and final episode", () => {
  const seasons: MockSeason[] = [
    {
      seasonNumber: 1,
      label: "Season 1",
      episodes: [
        {
          seasonNumber: 1,
          episodeNumber: 1,
          title: "S1E1",
          durationSeconds: 3000,
          thumbnailUrl: "",
        },
        {
          seasonNumber: 1,
          episodeNumber: 2,
          title: "S1E2",
          durationSeconds: 3000,
          thumbnailUrl: "",
        },
      ],
    },
    {
      seasonNumber: 2,
      label: "Season 2",
      episodes: [
        {
          seasonNumber: 2,
          episodeNumber: 1,
          title: "S2E1",
          durationSeconds: 3100,
          thumbnailUrl: "",
        },
      ],
    },
  ];

  // Mid-season -> next episode in same season
  const next1 = findNextEpisodeInSeasons(seasons, 1, 1);
  assert.equal(next1?.seasonNumber, 1);
  assert.equal(next1?.episodeNumber, 2);

  // Last episode of Season 1 -> first episode of Season 2
  const next2 = findNextEpisodeInSeasons(seasons, 1, 2);
  assert.equal(next2?.seasonNumber, 2);
  assert.equal(next2?.episodeNumber, 1);

  // Last episode of last season -> null
  const next3 = findNextEpisodeInSeasons(seasons, 2, 1);
  assert.equal(next3, null);
});
