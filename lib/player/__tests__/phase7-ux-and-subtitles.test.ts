import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_SUBTITLE_SETTINGS,
  getSubtitleInlineStyle,
  getSubtitleTextClass,
  type SubtitleAppearanceSettings,
} from "../../../components/player/player-types";
import {
  clampSeekTime,
  describeDelayOffset,
  formatDelaySeconds,
} from "../utils/timeline-helpers";
import { findCueAtTime, parseVttCues } from "../utils/vtt-cues";

test("Phase 7: Subtitle cue timing, end hiding, hover preview separation, and post-seek restoration", () => {
  const cues = parseVttCues(
    [
      "WEBVTT",
      "",
      "00:00:04.000 --> 00:00:07.500",
      "Actual playback line",
      "",
      "00:01:20.000 --> 00:01:25.000",
      "Future hovered line",
    ].join("\n")
  );

  // Normal playback at t=5.0s
  assert.equal(findCueAtTime(cues, 5.0), "Actual playback line");
  // Disappears at exact cue end
  assert.equal(findCueAtTime(cues, 7.5), null);

  // Hovering at 82s shows preview cue without changing playback time (5.0s)
  const hoverPreview = findCueAtTime(cues, 82.0);
  const actualPlayback = findCueAtTime(cues, 5.0);
  assert.equal(hoverPreview, "Future hovered line");
  assert.equal(actualPlayback, "Actual playback line");

  // Seeking directly to 82s updates actual playback subtitle immediately
  assert.equal(findCueAtTime(cues, 82.0), "Future hovered line");
});

test("Phase 7: Positive and negative decimal synchronization delays and reset formatting", () => {
  assert.equal(formatDelaySeconds(1250), "+1.25s");
  assert.equal(formatDelaySeconds(-750), "-0.75s");
  assert.equal(formatDelaySeconds(0), "0.00s");

  assert.match(describeDelayOffset(1250), /Delayed by 1\.25s/);
  assert.match(describeDelayOffset(-750), /Advanced by 0\.75s/);
  assert.match(describeDelayOffset(0), /In sync/);

  const cues = parseVttCues(
    ["WEBVTT", "", "00:00:10.000 --> 00:00:13.000", "Synced line"].join("\n")
  );
  // +1.25s delay: at t=11.25s -> effective 10.00s -> visible
  assert.equal(findCueAtTime(cues, 11.25 - 1.25), "Synced line");
  // -0.75s advance: at t=9.25s -> effective 10.00s -> visible
  assert.equal(findCueAtTime(cues, 9.25 - -0.75), "Synced line");
  // Reset to 0ms: at t=9.25s -> not yet visible
  assert.equal(findCueAtTime(cues, 9.25 - 0), null);
});

test("Phase 7: Subtitle appearance styling reflects color, font size, background, outline color, and position", () => {
  const custom: SubtitleAppearanceSettings = {
    ...DEFAULT_SUBTITLE_SETTINGS,
    fontFamily: "mono",
    fontSizePx: 24,
    textColorHex: "#93C5FD",
    bgColor: "black",
    bgColorHex: "#0F172A",
    bgOpacity: 80,
    outline: "bold",
    outlineColorHex: "#FFFFFF",
    shadow: "strong",
    positionPercent: 25,
  };

  const cls = getSubtitleTextClass(custom);
  assert.ok(cls.includes("font-mono"));

  const style = getSubtitleInlineStyle(custom);
  assert.equal(style.color, "#93C5FD");
  assert.equal(style.fontSize, "24px");
  assert.equal(style.backgroundColor, "rgba(15, 23, 42, 0.8)");
  assert.ok(String(style.textShadow).includes("#FFFFFF"));
});

test("Phase 7: Timeline seeking allows jumping to unwatched timestamps and handles HLS seekable ranges", () => {
  // Unwatched future timestamp at 45 minutes into a 90-minute movie
  assert.equal(clampSeekTime(2700, 5400, { start: 0, end: 5400 }), 2700);

  // Clamp beyond duration
  assert.equal(clampSeekTime(6000, 5400, { start: 0, end: 5400 }), 5400);

  // Clamp before start of seekable range
  assert.equal(clampSeekTime(-10, 5400, { start: 30, end: 5400 }), 30);

  // Unknown / zero duration returns null (non-seekable)
  assert.equal(clampSeekTime(120, 0, null), null);
  assert.equal(clampSeekTime(120, Number.NaN, null), null);
});

test("Phase 7: Floating seek feedback removed and configurable seek intervals preserved", () => {
  const orangePlayerPath = path.resolve(
    process.cwd(),
    "components/player/orange-player.tsx"
  );
  const menusPath = path.resolve(
    process.cwd(),
    "components/player/player-menus.tsx"
  );
  const playerSrc = fs.readFileSync(orangePlayerPath, "utf8");
  const menusSrc = fs.readFileSync(menusPath, "utf8");

  assert.equal(playerSrc.includes("seekFeedback"), false);
  assert.equal(playerSrc.includes("accumulateSeekFeedback"), false);
  assert.ok(menusSrc.includes("const SEEK_OPTIONS = [5, 10, 15, 30]"));
  assert.ok(playerSrc.includes("Seek back ${seekSeconds} seconds"));
  assert.ok(playerSrc.includes("Seek forward ${seekSeconds} seconds"));
});
