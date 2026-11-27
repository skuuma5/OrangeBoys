import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Phase 10: Website title is exactly OrangeBoys and favicon exists", () => {
  const layoutSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/layout.tsx"),
    "utf8"
  );
  assert.ok(layoutSrc.includes('title: "OrangeBoys"'));
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), "app/icon.png")),
    true
  );
});

test("Phase 10: Navbar includes Anime pill, shared layoutId active indicator, and GlassUserMenu", () => {
  const navbarSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/navbar.tsx"),
    "utf8"
  );
  assert.ok(navbarSrc.includes('href: "/anime"'));
  assert.ok(navbarSrc.includes('layoutId="navbar-active-pill"'));
  assert.ok(navbarSrc.includes("<GlassUserMenu />"));
});

test("Phase 10: TopTenSection and carousels use drag scroll without wheel hijacking", () => {
  const topTenSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/top-ten-section.tsx"),
    "utf8"
  );
  const contentSecSrc = fs.readFileSync(
    path.resolve(process.cwd(), "components/content-section.tsx"),
    "utf8"
  );
  assert.ok(topTenSrc.includes("useDragScroll"));
  assert.ok(topTenSrc.includes("overflow-y-hidden"));
  assert.equal(topTenSrc.includes("onWheel"), false);
  assert.ok(contentSecSrc.includes("useDragScroll"));
});

test("Phase 10: Details pages mount CommentsSection and Watchlist uses empty-state recommendations", () => {
  for (const rel of [
    "app/movie/[id]/page.tsx",
    "app/series/[id]/page.tsx",
    "app/anime/[id]/page.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.ok(
      src.includes("<CommentsSection"),
      `${rel} should mount CommentsSection`
    );
  }
  const watchlistSrc = fs.readFileSync(
    path.resolve(process.cwd(), "app/watchlist/page.tsx"),
    "utf8"
  );
  assert.ok(watchlistSrc.includes("<WatchlistEmptyRecommendations"));
});
