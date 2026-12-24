import { CalendarClock } from "lucide-react";

interface UnreleasedNoticeProps {
  title: string;
  releaseDateLabel: string | null;
  hasTrailers?: boolean;
}

export function UnreleasedBadge({
  releaseDateLabel,
}: {
  releaseDateLabel: string | null;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-xs font-semibold text-orange-200 backdrop-blur-md">
      <CalendarClock className="h-3.5 w-3.5 text-primary" />
      <span>
        Not yet released
        {releaseDateLabel ? ` · Expected ${releaseDateLabel}` : ""}
      </span>
    </div>
  );
}

export function UnreleasedPlayerCard({
  title,
  releaseDateLabel,
  hasTrailers = false,
}: UnreleasedNoticeProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-zinc-950/90 px-6 py-16 text-center backdrop-blur-md">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-primary">
        <CalendarClock className="h-7 w-7" />
      </div>
      <h3 className="text-xl font-bold text-white sm:text-2xl">
        Not Yet Released
      </h3>
      <p className="mt-2 max-w-md text-sm text-gray-400">
        {title} hasn&apos;t been released yet
        {releaseDateLabel ? ` (scheduled for ${releaseDateLabel})` : ""}, so
        streaming playback is not available yet.
      </p>
      {hasTrailers && (
        <a
          href="#trailers"
          className="mt-5 inline-flex h-10 items-center rounded-full border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white transition hover:border-primary hover:bg-primary"
        >
          Watch Trailers
        </a>
      )}
    </div>
  );
}
