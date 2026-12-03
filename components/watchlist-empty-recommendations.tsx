"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { Content } from "@/types";
import { ContentGrid } from "@/components/content-grid";
import { CustomSelect } from "@/components/ui/custom-select";
import WatchlistCoverflow, {
  type CoverflowSlide,
} from "@/components/watchlist-coverflow";
import {
  dedupeWatchlistItems,
  getWatchlistContentKey,
  groupWatchlistByStatus,
  upsertWatchlistItemInState,
} from "@/lib/watchlist-recommendations";
import {
  DEFAULT_WATCHLIST_STATUS,
  WATCHLIST_CATEGORIES,
  getWatchlistCategoryMeta,
  type WatchlistStatus,
} from "@/lib/watchlist-status";
import {
  notifyWatchlistUpdated,
  removeFromWatchlist,
  saveToWatchlist,
} from "@/lib/watchlist-client";

interface WatchlistEmptyRecommendationsProps {
  items: Content[];
  initialWatchlist?: Content[];
}

export function WatchlistEmptyRecommendations({
  items,
  initialWatchlist = [],
}: WatchlistEmptyRecommendationsProps) {
  const router = useRouter();
  const [watchlist, setWatchlist] = React.useState<Content[]>(() =>
    dedupeWatchlistItems(initialWatchlist)
  );
  const [recommendations, setRecommendations] = React.useState<Content[]>(() => {
    const saved = new Set(initialWatchlist.map((w) => getWatchlistContentKey(w)));
    return items.filter(
      (item) =>
        Boolean(item.posterUrl || item.backdropUrl) &&
        !saved.has(getWatchlistContentKey(item))
    );
  });
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const [loadingFresh, setLoadingFresh] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = React.useState<
    "ALL" | WatchlistStatus
  >("ALL");

  const seenKeysRef = React.useRef<Set<string>>(
    new Set([
      ...initialWatchlist.map((w) => getWatchlistContentKey(w)),
      ...items.map((item) => getWatchlistContentKey(item)),
    ])
  );

  React.useEffect(() => {
    const deduped = dedupeWatchlistItems(initialWatchlist);
    setWatchlist(deduped);
    const saved = new Set(deduped.map((w) => getWatchlistContentKey(w)));
    setRecommendations((prev) =>
      prev.filter((item) => !saved.has(getWatchlistContentKey(item)))
    );
    for (const item of deduped) {
      seenKeysRef.current.add(getWatchlistContentKey(item));
    }
  }, [initialWatchlist]);

  const fetchFreshRecommendations = React.useCallback(
    async (savedKeys: Set<string>) => {
      setLoadingFresh(true);
      try {
        const excludeSet = new Set<string>();
        seenKeysRef.current.forEach((k) => excludeSet.add(k));
        savedKeys.forEach((k) => excludeSet.add(k));

        const params = new URLSearchParams();
        if (excludeSet.size > 0) {
          params.set("exclude", Array.from(excludeSet).join(","));
        }
        const res = await fetch(
          `/api/watchlist/recommendations?${params.toString()}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        const fresh = ((data.items || []) as Content[]).filter(
          (candidate) =>
            Boolean(candidate.posterUrl || candidate.backdropUrl) &&
            !savedKeys.has(getWatchlistContentKey(candidate))
        );
        for (const item of fresh) {
          seenKeysRef.current.add(getWatchlistContentKey(item));
        }
        setRecommendations(fresh);
      } catch {
        // Ignore transient network errors; existing list remains intact
      } finally {
        setLoadingFresh(false);
      }
    },
    []
  );

  const handleAddItem = async (item: Content) => {
    const key = getWatchlistContentKey(item);
    if (savingKey === key) return;

    const alreadySaved = watchlist.some(
      (entry) => getWatchlistContentKey(entry) === key
    );
    if (alreadySaved) {
      setRecommendations((prev) =>
        prev.filter((candidate) => getWatchlistContentKey(candidate) !== key)
      );
      return;
    }

    const previousWatchlist = watchlist;
    const previousRecommendations = recommendations;

    const nextWatchlist = upsertWatchlistItemInState(
      watchlist,
      item,
      DEFAULT_WATCHLIST_STATUS
    );
    const nextRecommendations = recommendations.filter(
      (candidate) => getWatchlistContentKey(candidate) !== key
    );

    seenKeysRef.current.add(key);
    setErrorMessage(null);
    setSavingKey(key);
    setWatchlist(nextWatchlist);
    setRecommendations(nextRecommendations);

    const result = await saveToWatchlist(item, DEFAULT_WATCHLIST_STATUS);
    setSavingKey(null);

    if (!result.ok) {
      setWatchlist(previousWatchlist);
      setRecommendations(previousRecommendations);
      if (result.unauthorized) {
        router.push("/login?callbackUrl=%2Fwatchlist");
        return;
      }
      setErrorMessage("Could not add this title to My List. Please try again.");
      return;
    }

    if (nextRecommendations.length === 0) {
      const savedKeys = new Set(
        nextWatchlist.map((entry) => getWatchlistContentKey(entry))
      );
      await fetchFreshRecommendations(savedKeys);
    }

    router.refresh();
  };

  const handleStatusChange = async (
    item: Content,
    nextStatus: WatchlistStatus
  ) => {
    if (item.watchStatus === nextStatus) return;

    const previousWatchlist = watchlist;
    const nextWatchlist = upsertWatchlistItemInState(watchlist, item, nextStatus);
    setErrorMessage(null);
    setWatchlist(nextWatchlist);

    try {
      const res = await fetch("/api/watchlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId: item.id,
          type: item.type,
          status: nextStatus,
        }),
      });

      if (res.status === 401) {
        setWatchlist(previousWatchlist);
        router.push("/login?callbackUrl=%2Fwatchlist");
        return;
      }

      if (!res.ok) {
        setWatchlist(previousWatchlist);
        setErrorMessage("Could not update category. Please try again.");
        return;
      }

      notifyWatchlistUpdated(item.id, item.type, nextStatus);
      router.refresh();
    } catch {
      setWatchlist(previousWatchlist);
      setErrorMessage("Network error while updating category.");
    }
  };

  const handleRemoveItem = async (item: Content) => {
    const key = getWatchlistContentKey(item);
    const previousWatchlist = watchlist;
    setErrorMessage(null);
    setWatchlist((prev) =>
      prev.filter((entry) => getWatchlistContentKey(entry) !== key)
    );

    const result = await removeFromWatchlist(item.id, item.type);
    if (!result.ok) {
      setWatchlist(previousWatchlist);
      if (result.unauthorized) {
        router.push("/login?callbackUrl=%2Fwatchlist");
        return;
      }
      setErrorMessage("Could not remove title from My List. Please try again.");
      return;
    }

    router.refresh();
  };

  const handleAddSlide = (slide: CoverflowSlide) => {
    const match = recommendations.find(
      (item) => getWatchlistContentKey(item) === slide.id
    );
    if (match) {
      void handleAddItem(match);
    }
  };

  const coverflowSlides: CoverflowSlide[] = recommendations.map((item) => ({
    id: getWatchlistContentKey(item),
    title: item.title,
    image: item.posterUrl || item.backdropUrl,
    href: `/${item.type}/${item.id}`,
    type: item.type,
  }));

  const grouped = groupWatchlistByStatus(watchlist);
  const filteredWatchlist =
    selectedCategory === "ALL" ? watchlist : grouped[selectedCategory] || [];

  return (
    <div className="space-y-10">
      {/* Top Section: Coverflow Recommendations */}
      <section aria-label="Recommended content">
        <div className="mb-2 flex flex-col items-center text-center">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Pick something for your list
          </h1>
          <p className="mt-1 text-xs text-white/45 sm:text-sm">
            Random movies, TV shows &amp; anime — tap Add to save to Want to Watch
          </p>
        </div>

        {errorMessage && (
          <p className="mx-auto mb-4 max-w-md rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-center text-xs font-medium text-red-300">
            {errorMessage}
          </p>
        )}

        {coverflowSlides.length > 0 ? (
          <WatchlistCoverflow
            slides={coverflowSlides}
            onAddSlide={handleAddSlide}
            savingSlideId={savingKey}
          />
        ) : (
          <div className="flex h-[280px] items-center justify-center">
            <div className="flex items-center gap-2.5 text-sm font-medium text-white/70">
              {loadingFresh ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Loading fresh recommendations...</span>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    fetchFreshRecommendations(
                      new Set(watchlist.map((w) => getWatchlistContentKey(w)))
                    )
                  }
                  className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:border-primary hover:bg-primary"
                >
                  Load fresh recommendations
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Bottom Section: My List with Category Dropdown */}
      <section aria-label="My List" className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
            <span className="h-6 w-1.5 rounded-full bg-primary" />
            <span>My List</span>
            <span className="text-base font-normal text-white/40">
              ({filteredWatchlist.length})
            </span>
          </h2>

          <CustomSelect
            ariaLabel="Filter My List by watch status"
            variant="pill"
            value={selectedCategory}
            onChange={(val) =>
              setSelectedCategory(val as "ALL" | WatchlistStatus)
            }
            options={[
              { value: "ALL", label: `All (${watchlist.length})` },
              ...WATCHLIST_CATEGORIES.map((category) => ({
                value: category.value,
                label: `${category.label} (${(grouped[category.value] || []).length})`,
              })),
            ]}
          />
        </div>

        {watchlist.length === 0 && selectedCategory === "ALL" ? (
          <div className="mb-8 flex flex-col items-center gap-1 py-6 text-center">
            <h3 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              Your List is Empty
            </h3>
            <p className="text-sm text-white/50">
              Add your favorites with one click above
            </p>
          </div>
        ) : filteredWatchlist.length > 0 ? (
          <ContentGrid
            items={filteredWatchlist}
            hideAddAction
            onStatusChange={handleStatusChange}
            onRemoveItem={handleRemoveItem}
          />
        ) : (
          <div className="rounded-2xl border border-white/10 bg-zinc-950/50 px-5 py-8 text-center text-sm text-white/45">
            {selectedCategory === "ALL"
              ? "Your List is Empty"
              : getWatchlistCategoryMeta(selectedCategory).emptyMessage}
          </div>
        )}
      </section>
    </div>
  );
}
