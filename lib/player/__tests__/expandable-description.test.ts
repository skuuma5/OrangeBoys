import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DESCRIPTION_CHAR_LIMIT,
  getTruncatedDescription,
} from "../../../components/expandable-description";
import {
  BACK_TO_TOP_THRESHOLD,
  shouldShowBackToTop,
} from "../../../components/back-to-top";

test("getTruncatedDescription keeps descriptions up to 400 characters intact", () => {
  const exact400 = "a".repeat(DESCRIPTION_CHAR_LIMIT);
  const res = getTruncatedDescription(exact400);
  assert.equal(res.isTruncated, false);
  assert.equal(res.displayText, exact400);
});

test("getTruncatedDescription truncates descriptions exceeding 400 characters cleanly at word boundaries", () => {
  const words = Array.from({ length: 90 }, (_, i) => `word${i}`).join(" ");
  assert.ok(words.length > 400);

  const res = getTruncatedDescription(words);
  assert.equal(res.isTruncated, true);
  assert.ok(res.displayText.endsWith("..."));
  assert.ok(res.displayText.length <= 403);
  assert.equal(res.displayText.endsWith(" ..."), false);
});

test("ExpandableDescription is wired across detail pages, pause overlay, and trailers while main heroes keep fixed ellipsis clamp", () => {
  const expandableTargets = [
    "app/movie/[id]/page.tsx",
    "app/series/[id]/page.tsx",
    "app/anime/[id]/page.tsx",
    "components/player/player-pause-overlay.tsx",
    "components/youtube-shorts.tsx",
  ];

  for (const rel of expandableTargets) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.ok(
      src.includes("ExpandableDescription"),
      `${rel} should use ExpandableDescription`
    );
  }

  const heroSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/hero.tsx"),
    "utf8"
  );
  assert.equal(heroSrc.includes("ExpandableDescription"), false);
  assert.ok(heroSrc.includes("line-clamp-3"));

  const catalogHeroSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/catalog-hero.tsx"),
    "utf8"
  );
  assert.equal(catalogHeroSrc.includes("ExpandableDescription"), false);
  assert.ok(catalogHeroSrc.includes("line-clamp-2"));

  for (const rel of [
    "app/movie/[id]/page.tsx",
    "app/series/[id]/page.tsx",
    "app/anime/[id]/page.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(
      src.includes("absolute bottom-0 left-0 right-0 z-10"),
      false,
      `${rel} should use normal top-anchored flow rather than absolute bottom-0 so expansion pushes downward`
    );
  }
});

test("BackToTop hides near the top, appears after scrolling down, and mounts outside isolated footers", () => {
  assert.equal(shouldShowBackToTop(0), false);
  assert.equal(shouldShowBackToTop(BACK_TO_TOP_THRESHOLD), false);
  assert.equal(shouldShowBackToTop(BACK_TO_TOP_THRESHOLD + 1), true);

  const chromeSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/site-chrome.tsx"),
    "utf8"
  );
  const footerSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/footer.tsx"),
    "utf8"
  );
  const authFooterSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/auth-footer.tsx"),
    "utf8"
  );
  const backToTopSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/back-to-top.tsx"),
    "utf8"
  );

  assert.ok(chromeSrc.includes("<BackToTop />"));
  assert.equal(footerSrc.includes('aria-label="Back to top"'), false);
  assert.equal(authFooterSrc.includes('aria-label="Back to top"'), false);
  assert.ok(backToTopSrc.includes("z-[60]"));
});
