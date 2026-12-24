import assert from "node:assert/strict";
import test from "node:test";
import { getReleaseStatus } from "@/lib/release-status";

test("detects future release dates as unreleased", () => {
  const res = getReleaseStatus({
    releaseDate: "2099-05-07",
    status: "Planned",
  });
  assert.equal(res.isUnreleased, true);
  assert.equal(res.releaseDateLabel, "2099-05-07");
});

test("detects past released titles as released", () => {
  const res = getReleaseStatus({
    releaseDate: "2020-01-01",
    status: "Released",
  });
  assert.equal(res.isUnreleased, false);
});

test("detects planned show with no episodes as unreleased", () => {
  const res = getReleaseStatus({
    releaseDate: "",
    status: "In Production",
    hasEpisodes: false,
  });
  assert.equal(res.isUnreleased, true);
  assert.equal(res.releaseDateLabel, null);
});
