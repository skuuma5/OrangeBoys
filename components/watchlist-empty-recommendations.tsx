"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Plus, Star } from "lucide-react";
import type { Content } from "@/types";

interface WatchlistEmptyRecommendationsProps {
  items: Content[];
}

export function WatchlistEmptyRecommendations({
  items,
}: WatchlistEmptyRecommendationsProps) {
  const router = useRouter();
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});

  const handleAddToList = async (e: React.MouseEvent, item: Content) => {
    e.preventDefault();
    e.stopPropagation();
    if (savingId || savedIds[item.id]) return;
    setSavingId(item.id);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId: item.id,
          type: item.type,
          title: item.title,
          description: item.description,
          releaseDate: item.releaseDate,
          rating: item.rating,
          duration: item.duration,
          backdropUrl: item.backdropUrl,
          posterUrl: item.posterUrl,
        }),
      });
      if (res.status === 401) { router.push("/login"); return; }
      if (res.ok) {
        setSavedIds((prev) => ({ ...prev, [item.id]: true }));
        router.refresh();
      }
    } finally {
      setSavingId(null);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => {
        const isSaved = Boolean(savedIds[item.id]);
        const isSaving = savingId === item.id;
        return (
          <Link
            key={`${item.type}-${item.id}`}
            href={`/${item.type}/${item.id}`}
            className="group relative flex flex-col overflow-hidden rounded-2xl bg-zinc-900/70 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900">
              <img
                src={item.posterUrl || item.backdropUrl}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />

              <span className="absolute left-3.5 top-3.5 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                {item.type === "series" ? "TV Show" : item.type}
              </span>

              <button
                type="button"
                onClick={(e) => handleAddToList(e, item)}
                disabled={isSaving || isSaved}
                aria-label={`Add ${item.title} to My List`}
                className={`absolute right-3.5 top-3.5 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold backdrop-blur-md transition-all ${
                  isSaved
                    ? "bg-emerald-600 text-white"
                    : "border border-white/20 bg-black/65 text-white hover:border-primary hover:bg-primary"
                }`}
              >
                {isSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isSaving ? "Adding..." : "Add"}</span>
                  </>
                )}
              </button>

              <div className="absolute inset-x-0 bottom-0 space-y-1.5 p-4">
                <h3 className="line-clamp-1 text-base font-bold text-white transition-colors group-hover:text-primary">
                  {item.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-white/75">
                  {item.rating > 0 && (
                    <span className="flex items-center gap-1 font-semibold text-orange-400">
                      <Star className="h-3 w-3 fill-current" />
                      {item.rating}
                    </span>
                  )}
                  {item.releaseDate && (
                    <>
                      <span className="text-white/40">•</span>
                      <span>{item.releaseDate}</span>
                    </>
                  )}
                  {item.genres?.[0] && (
                    <>
                      <span className="text-white/40">•</span>
                      <span className="truncate">{item.genres[0]}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
