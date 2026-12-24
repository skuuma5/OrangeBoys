const UNRELEASED_STATUSES = new Set([
  "rumored",
  "planned",
  "in production",
  "post production",
]);

export interface ReleaseStatusInfo {
  isUnreleased: boolean;
  releaseDateLabel: string | null;
}

export function getReleaseStatus({
  releaseDate,
  status,
  hasEpisodes,
}: {
  releaseDate?: string | null;
  status?: string | null;
  hasEpisodes?: boolean;
}): ReleaseStatusInfo {
  const trimmedDate = releaseDate?.trim() || "";
  const normalizedStatus = status?.trim().toLowerCase() || "";
  const todayIso = new Date().toISOString().slice(0, 10);

  const isFutureDate =
    /^\d{4}-\d{2}-\d{2}$/.test(trimmedDate) && trimmedDate > todayIso;

  const isUnreleasedStatus =
    normalizedStatus !== "" &&
    UNRELEASED_STATUSES.has(normalizedStatus) &&
    normalizedStatus !== "released";

  const isUnreleased =
    isFutureDate ||
    (isUnreleasedStatus && !hasEpisodes) ||
    (!trimmedDate && hasEpisodes === false);

  return {
    isUnreleased,
    releaseDateLabel: trimmedDate || null,
  };
}
