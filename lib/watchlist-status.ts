export const WATCHLIST_STATUSES = [
  "WATCHING_NOW",
  "WATCH_LATER",
  "CONTINUE_LATER",
  "WANT_TO_WATCH",
] as const;

export type WatchlistStatus = (typeof WATCHLIST_STATUSES)[number];

export const DEFAULT_WATCHLIST_STATUS: WatchlistStatus = "WANT_TO_WATCH";

export interface WatchlistCategoryMeta {
  value: WatchlistStatus;
  label: string;
  emptyMessage: string;
}

export const WATCHLIST_CATEGORIES: readonly WatchlistCategoryMeta[] = [
  {
    value: "WATCHING_NOW",
    label: "Watching Now",
    emptyMessage: "No movies or shows in Watching Now yet.",
  },
  {
    value: "WATCH_LATER",
    label: "Watch Later",
    emptyMessage: "No movies or shows in Watch Later yet.",
  },
  {
    value: "CONTINUE_LATER",
    label: "Continue Later",
    emptyMessage: "No movies or shows in Continue Later yet.",
  },
  {
    value: "WANT_TO_WATCH",
    label: "Want to Watch",
    emptyMessage: "No movies or shows in Want to Watch yet.",
  },
] as const;

export function isWatchlistStatus(value: unknown): value is WatchlistStatus {
  return (
    typeof value === "string" &&
    (WATCHLIST_STATUSES as readonly string[]).includes(value)
  );
}

export function normalizeWatchlistStatus(value: unknown): WatchlistStatus {
  if (isWatchlistStatus(value)) return value;
  return DEFAULT_WATCHLIST_STATUS;
}

export function getWatchlistCategoryMeta(
  status: WatchlistStatus
): WatchlistCategoryMeta {
  return (
    WATCHLIST_CATEGORIES.find((cat) => cat.value === status) ||
    WATCHLIST_CATEGORIES[3]
  );
}
