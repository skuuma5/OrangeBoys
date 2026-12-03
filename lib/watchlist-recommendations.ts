import type { Content } from "@/types";
import {
  DEFAULT_WATCHLIST_STATUS,
  WATCHLIST_CATEGORIES,
  normalizeWatchlistStatus,
  type WatchlistStatus,
} from "@/lib/watchlist-status";

export const WATCHLIST_RECOMMENDATION_COUNT = 7;

export function getWatchlistContentKey(item: {
  type: string;
  id?: string | null;
  tmdbId?: string | null;
}): string {
  return `${item.type}:${item.tmdbId || item.id || ""}`;
}

export function shuffleItems<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deduplicates a watchlist by `type:id` and normalizes each item's `watchStatus`.
 */
export function dedupeWatchlistItems(items: Content[]): Content[] {
  const seen = new Set<string>();
  const result: Content[] = [];
  for (const item of items) {
    const key = getWatchlistContentKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      ...item,
      watchStatus: normalizeWatchlistStatus(item.watchStatus),
    });
  }
  return result;
}

/**
 * Adds or moves a title into `status` without ever duplicating it in My List.
 */
export function upsertWatchlistItemInState(
  list: Content[],
  item: Content,
  status: WatchlistStatus = DEFAULT_WATCHLIST_STATUS
): Content[] {
  const targetKey = getWatchlistContentKey(item);
  const filtered = list.filter(
    (entry) => getWatchlistContentKey(entry) !== targetKey
  );
  return [{ ...item, watchStatus: status }, ...filtered];
}

/**
 * Groups deduplicated My List items into the four Anime Slayer-inspired categories.
 */
export function groupWatchlistByStatus(
  items: Content[]
): Record<WatchlistStatus, Content[]> {
  const groups: Record<WatchlistStatus, Content[]> = {
    WATCHING_NOW: [],
    WATCH_LATER: [],
    CONTINUE_LATER: [],
    WANT_TO_WATCH: [],
  };

  for (const item of dedupeWatchlistItems(items)) {
    const status = normalizeWatchlistStatus(item.watchStatus);
    groups[status].push(item);
  }

  // Ensure every configured category key exists cleanly
  for (const cat of WATCHLIST_CATEGORIES) {
    if (!groups[cat.value]) groups[cat.value] = [];
  }

  return groups;
}

/**
 * Picks up to `limit` unique random items interleaved across pools (movies, TV, anime),
 * excluding any item matching `excludedKeys`.
 */
export function pickRandomRecommendations(
  pools: Content[][],
  excludedKeys: Set<string>,
  limit = WATCHLIST_RECOMMENDATION_COUNT
): Content[] {
  const shuffledPools = pools.map((pool) => shuffleItems(pool));
  const picked: Content[] = [];
  const seen = new Set<string>(excludedKeys);

  const maxLen = Math.max(0, ...shuffledPools.map((pool) => pool.length));
  for (let i = 0; i < maxLen && picked.length < limit; i++) {
    for (const pool of shuffledPools) {
      const candidate = pool[i];
      if (!candidate || !candidate.id) continue;
      const key = getWatchlistContentKey(candidate);
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(candidate);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}
