"use client";

import * as React from "react";
import { ArrowLeft, Play, Radio, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  OrangePlayer,
  type LiveTunerControls,
} from "@/components/player/orange-player";
import type {
  LiveChannelQuery,
  PlayerMediaMetadata,
} from "@/components/player/player-types";
import { TunerCategoryBar } from "@/components/tuner/tuner-category-bar";
import { TunerDial } from "@/components/tuner/tuner-dial";
import { TunerGuide } from "@/components/tuner/tuner-guide";
import { searchAndRankChannels } from "@/lib/xtream/channel-search";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import {
  ChannelLogo,
  formatClockNow,
  formatLocalTime,
  getMinutesLeft,
  type ChannelEpgData,
  type TunerCategory,
  type TunerChannel,
} from "@/components/tuner/tuner-types";

const LAST_CHANNEL_KEY = "orangeboys_last_live_channel_id";

export function LiveTvBrowser() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [connectionError, setConnectionError] = React.useState(false);
  const [hasProvider, setHasProvider] = React.useState(true);
  const [categories, setCategories] = React.useState<TunerCategory[]>([]);
  const [allChannels, setAllChannels] = React.useState<TunerChannel[]>([]);

  const [selectedCategoryId, setSelectedCategoryId] = React.useState("all");
  const [selectedChannel, setSelectedChannel] =
    React.useState<TunerChannel | null>(null);
  const [onAirChannel, setOnAirChannel] = React.useState<TunerChannel | null>(
    null
  );
  const [previousChannel, setPreviousChannel] =
    React.useState<TunerChannel | null>(null);

  const [isExpanded, setIsExpanded] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);

  const [searchInput, setSearchInput] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = React.useState(false);
  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null);
  const [searchResults, setSearchResults] = React.useState<TunerChannel[]>([]);
  const [searchTotal, setSearchTotal] = React.useState(0);
  const [searchLoading, setSearchLoading] = React.useState(false);
  const searchSeqRef = React.useRef(0);
  const fetchRunRef = React.useRef(0);

  const [epgByChannel, setEpgByChannel] = React.useState<
    Record<string, ChannelEpgData>
  >({});
  const epgInFlightRef = React.useRef<Set<string>>(new Set());

  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const playerWrapperRef = React.useRef<HTMLDivElement>(null);

  // Live local clock
  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const fetchAllChannels = React.useCallback(async () => {
    const runId = ++fetchRunRef.current;
    setLoading(true);
    setConnectionError(false);
    try {
      const res = await fetch("/api/live-tv/channels?limit=5000&page=1");
      if (!res.ok) {
        setConnectionError(true);
        return;
      }
      const data = (await res.json()) as {
        hasProvider: boolean;
        categories: TunerCategory[];
        channels: TunerChannel[];
        hasMore?: boolean;
      };
      if (runId !== fetchRunRef.current) return;

      setHasProvider(data.hasProvider);
      setCategories(data.categories ?? []);
      setAllChannels(data.channels ?? []);

      if (data.channels.length > 0) {
        let initial = data.channels[0];
        try {
          const savedId = window.localStorage.getItem(LAST_CHANNEL_KEY);
          const found = savedId
            ? data.channels.find((c) => c.id === savedId)
            : null;
          if (found) initial = found;
        } catch {
          // Ignore storage errors
        }
        setSelectedChannel((prev) =>
          prev && data.channels.some((c) => c.id === prev.id) ? prev : initial
        );
        setOnAirChannel((prev) =>
          prev && data.channels.some((c) => c.id === prev.id) ? prev : initial
        );
      } else {
        setSelectedChannel(null);
        setOnAirChannel(null);
      }
      setLoading(false);

      // Load any remaining pages beyond 5,000 channels in the background
      let nextPage = 2;
      let hasMore = Boolean(data.hasMore);
      while (hasMore && runId === fetchRunRef.current) {
        const pageRes = await fetch(
          `/api/live-tv/channels?limit=5000&page=${nextPage}`
        );
        if (!pageRes.ok || runId !== fetchRunRef.current) break;
        const pageData = (await pageRes.json()) as {
          channels: TunerChannel[];
          hasMore?: boolean;
        };
        if (runId !== fetchRunRef.current) break;
        const batch = pageData.channels ?? [];
        if (batch.length > 0) {
          setAllChannels((prev) => {
            const seen = new Set(prev.map((c) => c.id));
            const additions = batch.filter((c) => !seen.has(c.id));
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }
        hasMore = Boolean(pageData.hasMore) && batch.length > 0;
        nextPage++;
      }
    } catch {
      if (runId === fetchRunRef.current) {
        setConnectionError(true);
      }
    } finally {
      if (runId === fetchRunRef.current) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    void fetchAllChannels();
  }, [fetchAllChannels]);

  const filteredChannels = React.useMemo(() => {
    if (selectedCategoryId === "all") return allChannels;
    return allChannels.filter((c) => c.categoryId === selectedCategoryId);
  }, [allChannels, selectedCategoryId]);

  const ensureEpgForChannels = React.useCallback(
    async (channelIds: string[]) => {
      const missing = channelIds.filter(
        (id) => !epgByChannel[id] && !epgInFlightRef.current.has(id)
      );
      if (missing.length === 0) return;

      const batch = missing.slice(0, 30);
      batch.forEach((id) => epgInFlightRef.current.add(id));

      try {
        const res = await fetch(
          `/api/live-tv/epg?channelIds=${encodeURIComponent(batch.join(","))}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          items?: Record<string, ChannelEpgData>;
        };
        if (data.items) {
          setEpgByChannel((prev) => ({ ...prev, ...data.items }));
        }
      } catch {
        // EPG is optional
      } finally {
        batch.forEach((id) => epgInFlightRef.current.delete(id));
      }
    },
    [epgByChannel]
  );

  // Fetch EPG on demand for selected & on-air channels
  React.useEffect(() => {
    const ids: string[] = [];
    if (selectedChannel) ids.push(selectedChannel.id);
    if (onAirChannel && onAirChannel.id !== selectedChannel?.id) {
      ids.push(onAirChannel.id);
    }
    if (ids.length > 0) {
      void ensureEpgForChannels(ids);
    }
  }, [selectedChannel?.id, onAirChannel?.id, ensureEpgForChannels]);

  const tuneChannel = React.useCallback(
    (channel: TunerChannel) => {
      setOnAirChannel((prevOnAir) => {
        if (prevOnAir && prevOnAir.id !== channel.id) {
          setPreviousChannel(prevOnAir);
        }
        return channel;
      });
      setSelectedChannel(channel);
      setDetailsOpen(false);
      try {
        window.localStorage.setItem(LAST_CHANNEL_KEY, channel.id);
      } catch {
        // Ignore storage errors
      }
      if (
        selectedCategoryId !== "all" &&
        channel.categoryId !== selectedCategoryId
      ) {
        setSelectedCategoryId("all");
      }
    },
    [selectedCategoryId]
  );

  const stepOnAir = React.useCallback(
    (delta: number) => {
      const pool = filteredChannels.length ? filteredChannels : allChannels;
      if (!pool.length || !onAirChannel) return;
      const idx = pool.findIndex((c) => c.id === onAirChannel.id);
      const nextIdx =
        idx < 0 ? 0 : (idx + delta + pool.length) % pool.length;
      tuneChannel(pool[nextIdx]);
    },
    [filteredChannels, allChannels, onAirChannel, tuneChannel]
  );

  const handleLastChannel = React.useCallback(() => {
    if (previousChannel) {
      tuneChannel(previousChannel);
    }
  }, [previousChannel, tuneChannel]);

  const handleSelectCategory = (catId: string) => {
    setSelectedCategoryId(catId);
    setDetailsOpen(false);
    const nextList =
      catId === "all"
        ? allChannels
        : allChannels.filter((c) => c.categoryId === catId);
    if (
      nextList.length > 0 &&
      (!selectedChannel || !nextList.some((c) => c.id === selectedChannel.id))
    ) {
      setSelectedChannel(nextList[0]);
    }
  };

  // Keyboard navigation: Left/Right browse dial, Enter watches, Escape closes overlays
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "Escape") {
        setGuideOpen(false);
        setSearchOpen(false);
        return;
      }
      if (guideOpen) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        if (!filteredChannels.length) return;
        e.preventDefault();
        const curIdx = selectedChannel
          ? filteredChannels.findIndex((c) => c.id === selectedChannel.id)
          : 0;
        const delta = e.key === "ArrowRight" ? 1 : -1;
        const nextIdx = Math.max(
          0,
          Math.min(filteredChannels.length - 1, (curIdx < 0 ? 0 : curIdx) + delta)
        );
        setSelectedChannel(filteredChannels[nextIdx]);
      } else if (
        e.key === "Enter" &&
        target?.tagName !== "BUTTON" &&
        selectedChannel
      ) {
        e.preventDefault();
        tuneChannel(selectedChannel);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filteredChannels, selectedChannel, guideOpen, tuneChannel]);

  // Search all imported channels regardless of selected category, ignoring stale responses
  React.useEffect(() => {
    const q = searchInput.trim();
    const seq = ++searchSeqRef.current;

    if (!q) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchLoading(false);
      return;
    }

    const local = searchAndRankChannels(allChannels, q, {
      limit: 40,
      getExtraText: (ch) => {
        const epg = epgByChannel[ch.id];
        const catName = ch.categoryName ?? "";
        if (!epg) return catName || undefined;
        return [
          catName,
          epg.current?.title ?? "",
          ...(epg.upcoming?.map((u) => u.title) ?? []),
        ]
          .filter(Boolean)
          .join(" ");
      },
    });
    setSearchResults(local.results);
    setSearchTotal(local.total);

    const controller = new AbortController();
    setSearchLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/live-tv/channels?search=${encodeURIComponent(q)}&limit=40`,
          { signal: controller.signal }
        );
        if (!res.ok || controller.signal.aborted || seq !== searchSeqRef.current) {
          return;
        }
        const data = (await res.json()) as {
          channels?: TunerChannel[];
          total?: number;
        };
        if (controller.signal.aborted || seq !== searchSeqRef.current) {
          return;
        }
        const serverChannels = data.channels ?? [];
        setSearchResults(serverChannels);
        setSearchTotal(
          typeof data.total === "number" ? data.total : serverChannels.length
        );
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
      } finally {
        if (!controller.signal.aborted && seq === searchSeqRef.current) {
          setSearchLoading(false);
        }
      }
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchInput, allChannels, epgByChannel]);

  const handlePickSearchResult = React.useCallback((ch: TunerChannel) => {
    setAllChannels((prev) =>
      prev.some((item) => item.id === ch.id) ? prev : [...prev, ch]
    );
    setSelectedCategoryId(ch.categoryId ?? "all");
    setSelectedChannel(ch);
    setDetailsOpen(false);
    setSearchInput("");
    setSearchOpen(false);
  }, []);

  const playerMetadata: PlayerMediaMetadata | null = React.useMemo(() => {
    if (!onAirChannel) return null;
    const curProg = epgByChannel[onAirChannel.id]?.current;
    return {
      mediaType: "live",
      title: onAirChannel.name,
      logoUrl: onAirChannel.logoUrl ?? undefined,
      overview: curProg?.title ?? onAirChannel.categoryName ?? undefined,
      durationSeconds: 0,
    };
  }, [onAirChannel, epgByChannel]);

  const liveChannelQuery: LiveChannelQuery | undefined = React.useMemo(() => {
    if (!onAirChannel) return undefined;
    return {
      channelId: onAirChannel.id,
      streamUrl: `/api/live-tv/stream/${encodeURIComponent(onAirChannel.id)}`,
    };
  }, [onAirChannel]);

  const liveTunerControls: LiveTunerControls | undefined = React.useMemo(() => {
    if (!onAirChannel) return undefined;
    return {
      channelNumber: onAirChannel.channelNumber,
      channelName: onAirChannel.name,
      logoUrl: onAirChannel.logoUrl,
      onPrevChannel: () => stepOnAir(-1),
      onNextChannel: () => stepOnAir(1),
      onLastChannel: handleLastChannel,
      hasLastChannel: Boolean(previousChannel && previousChannel.id !== onAirChannel.id),
      previousChannelName: previousChannel?.name,
      isExpanded,
      onToggleExpand: () => setIsExpanded((prev) => !prev),
    };
  }, [
    onAirChannel,
    stepOnAir,
    handleLastChannel,
    previousChannel,
    isExpanded,
  ]);

  if (!loading && !hasProvider && !connectionError) {
    return (
      <div className="min-h-screen bg-[#0B0A09] px-4 pb-28 pt-28 text-[#F4EFEA] sm:px-8">
        <div className="mx-auto max-w-xl rounded-xl border border-[#2E2621] bg-[#14110F] p-10 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-[#ED773C]/30 bg-[#ED773C]/15 text-[#ED773C]">
            <Radio className="h-7 w-7" />
          </div>
          <h1
            className="text-3xl font-bold uppercase tracking-wide"
            style={{ fontFamily: "var(--font-ticket-display)" }}
          >
            Live TV Not Published
          </h1>
          <p className="mt-2 text-sm text-[#A79E96]">
            No Live TV channels are published yet. An administrator can configure
            and publish channels from the Admin Panel.
          </p>
        </div>
      </div>
    );
  }

  const selectedEpg = selectedChannel ? epgByChannel[selectedChannel.id] : undefined;
  const currentProg = selectedEpg?.current ?? null;
  const upcomingProgs = selectedEpg?.upcoming ?? [];
  const isSelectedOnAir = Boolean(
    selectedChannel && onAirChannel && selectedChannel.id === onAirChannel.id
  );
  const activeCategoryName =
    selectedCategoryId === "all"
      ? "All channels"
      : categories.find((c) => c.id === selectedCategoryId)?.name ?? "All channels";

  return (
    <div className="min-h-screen bg-[#0B0A09] pb-24 pt-2 text-[#F4EFEA] md:pb-8 md:pt-24">
      <div className="mx-auto max-w-[1600px]">
        {/* Header */}
        <header className="flex items-center gap-2.5 px-3 py-2.5 md:gap-4 md:px-7 md:py-3">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) router.back();
              else router.push("/");
            }}
            aria-label="Go back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/10 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div
            className="whitespace-nowrap text-base font-bold md:text-xl"
            style={{ fontFamily: "var(--font-ticket-display)" }}
          >
            OrangeBoys <b className="text-[#ED773C]">Tuner</b>
          </div>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="hidden min-h-[38px] rounded-md border border-[#2E2621] px-3.5 py-1.5 text-sm font-medium text-[#F4EFEA] transition hover:border-[#ED773C] md:inline-flex md:items-center"
          >
            Guide
          </button>

          <span className="hidden text-sm tabular-nums text-[#A79E96] md:inline">
            {formatClockNow(new Date(nowMs))}
          </span>

          {/* Mobile Search Toggle Button */}
          <button
            type="button"
            aria-label={mobileSearchExpanded ? "Close search" : "Search channels"}
            aria-expanded={mobileSearchExpanded}
            onClick={() => {
              setMobileSearchExpanded((prev) => {
                const next = !prev;
                if (next) {
                  window.setTimeout(() => mobileSearchInputRef.current?.focus(), 80);
                } else {
                  setSearchInput("");
                  setSearchOpen(false);
                }
                return next;
              });
            }}
            className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/85 transition hover:bg-white/10 md:hidden"
          >
            {mobileSearchExpanded ? (
              <X className="h-5 w-5" />
            ) : (
              <Search className="h-5 w-5" />
            )}
          </button>

          {/* Desktop Search */}
          <div className="relative ml-auto hidden min-w-0 md:block md:w-80">
            <input
              type="search"
              value={searchInput}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchResults[0]) {
                  e.preventDefault();
                  handlePickSearchResult(searchResults[0]);
                } else if (e.key === "Escape") {
                  setSearchInput("");
                  setSearchOpen(false);
                }
              }}
              placeholder="Channel, number or programme"
              aria-label="Search channels"
              autoComplete="off"
              className="min-h-[40px] w-full rounded-md border border-[#2E2621] bg-[#14110F] px-3 py-2 text-sm text-[#F4EFEA] placeholder:text-[#A79E96] focus:border-[#ED773C] focus:outline-none"
            />
            {searchOpen && searchInput.trim() && (
              <div className="absolute left-0 right-0 top-11 z-40 max-h-80 overflow-y-auto rounded-lg border border-[#2E2621] bg-[#1D1815] shadow-2xl">
                {searchResults.length > 0 ? (
                  <>
                    {searchResults.map((ch) => {
                      const progTitle = epgByChannel[ch.id]?.current?.title;
                      const subtitle = ch.categoryName
                        ? progTitle
                          ? `${ch.categoryName} · ${progTitle}`
                          : ch.categoryName
                        : progTitle || "Live";
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handlePickSearchResult(ch)}
                          className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-[#2A221D]"
                        >
                          <ChannelLogo
                            src={ch.logoUrl}
                            name={ch.name}
                            channelNumber={ch.channelNumber}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-[#F4EFEA]">
                              {ch.channelNumber} {ch.name}
                            </span>
                            <span className="block truncate text-xs text-[#A79E96]">
                              {subtitle}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {searchTotal > searchResults.length && (
                      <div className="border-t border-[#2E2621] bg-[#14110F] px-3 py-2 text-xs text-[#A79E96]">
                        {searchTotal - searchResults.length} more matching{" "}
                        {searchTotal - searchResults.length === 1
                          ? "channel"
                          : "channels"}{" "}
                        — type more to narrow results
                      </div>
                    )}
                  </>
                ) : searchLoading ? (
                  <p className="p-3.5 text-sm text-[#A79E96]">
                    Searching channels...
                  </p>
                ) : (
                  <p className="p-3.5 text-sm text-[#A79E96]">
                    No channel or programme matches.
                  </p>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Mobile Animated Search Bar */}
        <AnimatePresence initial={false}>
          {mobileSearchExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-visible px-3 pb-2.5 md:hidden"
            >
              <div className="relative">
                <input
                  ref={mobileSearchInputRef}
                  type="search"
                  value={searchInput}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchResults[0]) {
                      e.preventDefault();
                      handlePickSearchResult(searchResults[0]);
                      setMobileSearchExpanded(false);
                    } else if (e.key === "Escape") {
                      setSearchInput("");
                      setSearchOpen(false);
                      setMobileSearchExpanded(false);
                    }
                  }}
                  placeholder="Channel, number or programme"
                  aria-label="Search channels"
                  autoComplete="off"
                  className="min-h-[40px] w-full rounded-md border border-[#2E2621] bg-[#14110F] px-3 py-2 text-sm text-[#F4EFEA] placeholder:text-[#A79E96] focus:border-[#ED773C] focus:outline-none"
                />
                {searchOpen && searchInput.trim() && (
                  <div className="absolute left-0 right-0 top-11 z-40 max-h-72 overflow-y-auto rounded-lg border border-[#2E2621] bg-[#1D1815] shadow-2xl">
                    {searchResults.length > 0 ? (
                      <>
                        {searchResults.map((ch) => {
                          const progTitle = epgByChannel[ch.id]?.current?.title;
                          const subtitle = ch.categoryName
                            ? progTitle
                              ? `${ch.categoryName} · ${progTitle}`
                              : ch.categoryName
                            : progTitle || "Live";
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                handlePickSearchResult(ch);
                                setMobileSearchExpanded(false);
                              }}
                              className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-[#2A221D]"
                            >
                              <ChannelLogo
                                src={ch.logoUrl}
                                name={ch.name}
                                channelNumber={ch.channelNumber}
                                size="sm"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-[#F4EFEA]">
                                  {ch.channelNumber} {ch.name}
                                </span>
                                <span className="block truncate text-xs text-[#A79E96]">
                                  {subtitle}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                        {searchTotal > searchResults.length && (
                          <div className="border-t border-[#2E2621] bg-[#14110F] px-3 py-2 text-xs text-[#A79E96]">
                            {searchTotal - searchResults.length} more matching{" "}
                            {searchTotal - searchResults.length === 1
                              ? "channel"
                              : "channels"}{" "}
                            — type more to narrow results
                          </div>
                        )}
                      </>
                    ) : searchLoading ? (
                      <p className="p-3.5 text-sm text-[#A79E96]">
                        Searching channels...
                      </p>
                    ) : (
                      <p className="p-3.5 text-sm text-[#A79E96]">
                        No channel or programme matches.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Player + Panel Grid */}
        <div
          className={`grid grid-cols-1 gap-3 md:gap-7 md:px-7 ${
            isExpanded ? "" : "lg:grid-cols-[minmax(0,1fr)_360px]"
          }`}
        >
          {/* Left: 16:9 OrangePlayer */}
          <div
            ref={playerWrapperRef}
            className="relative aspect-video w-full self-start overflow-hidden bg-black md:rounded-lg"
          >
            {connectionError ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#0B0A09] p-5 text-center">
                <h3 className="text-base font-bold text-[#F4EFEA] sm:text-lg">
                  Can&apos;t reach the TV service
                </h3>
                <p className="text-xs text-[#A79E96] sm:text-sm">
                  Check your connection. We&apos;ll keep your channel.
                </p>
                <button
                  type="button"
                  onClick={() => void fetchAllChannels()}
                  className="mt-1 min-h-[44px] rounded-md bg-[#ED773C] px-5 py-2 text-sm font-semibold text-[#160B04] transition hover:bg-[#ff8a4f]"
                >
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0B0A09] p-5 text-center">
                <div
                  className="pointer-events-none absolute inset-x-0 h-[3px] bg-[#ED773C] shadow-[0_0_24px_6px_rgba(237,119,60,0.5)] motion-reduce:hidden"
                  style={{ animation: "tuner-sweep 0.7s ease-in-out infinite alternate" }}
                />
                <b className="text-sm font-semibold text-[#F4EFEA]">
                  Loading channels
                </b>
              </div>
            ) : onAirChannel && playerMetadata && liveChannelQuery ? (
              <OrangePlayer
                key={onAirChannel.id}
                metadata={playerMetadata}
                initialTimeSeconds={0}
                liveChannel={liveChannelQuery}
                liveTuner={liveTunerControls}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#080706] text-sm text-[#A79E96]">
                Select a channel to start watching
              </div>
            )}
          </div>

          {/* Right: Selected Channel Panel (hidden when Expand is active) */}
          {!isExpanded && (
            <section
              aria-live="polite"
              className="flex min-w-0 flex-col gap-2 px-3.5 md:gap-2.5 md:px-0"
            >
              {loading ? (
                <div aria-busy="true" className="space-y-4">
                  <div className="flex items-end justify-between gap-2.5">
                    <Skeleton className="h-10 w-24 rounded-lg md:h-16 md:w-32" />
                    <Skeleton className="hidden h-[54px] w-[96px] rounded-md md:block" />
                  </div>
                  <Skeleton className="h-4 w-2/3 rounded" />
                  <Skeleton className="hidden aspect-video max-h-[130px] w-full rounded-md md:block" />
                  <SkeletonText lines={2} />
                  <Skeleton className="h-11 w-full rounded-md" />
                </div>
              ) : selectedChannel ? (
                <>
                  {/* Number + Logo */}
                  <div className="flex items-end justify-between gap-2.5">
                    <div
                      className="text-[32px] font-bold leading-[0.95] tracking-tight text-[#ED773C] md:text-[64px]"
                      style={{ fontFamily: "var(--font-ticket-display)" }}
                    >
                      {selectedChannel.channelNumber}
                    </div>
                    <div className="hidden md:block">
                      <ChannelLogo
                        src={selectedChannel.logoUrl}
                        name={selectedChannel.name}
                        channelNumber={selectedChannel.channelNumber}
                        size="lg"
                      />
                    </div>
                  </div>

                  {/* Channel name · category · status */}
                  <div className="text-sm text-[#A79E96]">
                    {selectedChannel.name}
                    {selectedChannel.categoryName
                      ? ` · ${selectedChannel.categoryName}`
                      : ""}
                    {" · "}
                    {isSelectedOnAir ? (
                      <b className="text-[#ED773C]">ON AIR</b>
                    ) : (
                      <span>browsing</span>
                    )}
                  </div>

                  {/* Plain logo card (no fake illustrations) */}
                  <div className="hidden aspect-video max-h-[130px] w-full items-center justify-center rounded-md bg-[#14110F] md:flex">
                    <ChannelLogo
                      src={selectedChannel.logoUrl}
                      name={selectedChannel.name}
                      channelNumber={selectedChannel.channelNumber}
                      size="lg"
                    />
                  </div>

                  {/* Programme Info (real EPG only) */}
                  {currentProg ? (
                    <>
                      <h2 className="text-lg font-bold text-[#F4EFEA] md:text-[23px] md:leading-tight">
                        {currentProg.title}
                      </h2>
                      <div className="h-[3px] w-full bg-[#2E2621]">
                        <div
                          className="h-full bg-[#ED773C]"
                          style={{ width: `${currentProg.progress}%` }}
                        />
                      </div>
                      <div className="hidden items-center justify-between text-xs text-[#A79E96] md:flex">
                        <span>{formatLocalTime(currentProg.startIso)}</span>
                        <span>
                          {getMinutesLeft(currentProg.endIso, nowMs)} min left
                        </span>
                        <span>{formatLocalTime(currentProg.endIso)}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate text-[#A79E96]">
                          Next: {upcomingProgs[0]?.title ?? "—"}
                        </span>
                        <button
                          type="button"
                          aria-expanded={detailsOpen}
                          onClick={() => setDetailsOpen((prev) => !prev)}
                          className="min-h-[38px] shrink-0 rounded-md border border-[#2E2621] px-3 py-1 text-xs font-medium text-[#F4EFEA] transition hover:border-[#ED773C]"
                        >
                          {detailsOpen ? "Less" : "Details"}
                        </button>
                      </div>

                      {detailsOpen && (
                        <div className="space-y-2 border-t border-[#2E2621] pt-2 text-xs text-[#A79E96]">
                          {currentProg.description && (
                            <p className="text-[#F4EFEA]/90">
                              {currentProg.description}
                            </p>
                          )}
                          {upcomingProgs.length > 0 && (
                            <ul className="space-y-1.5">
                              {upcomingProgs.slice(0, 3).map((u) => (
                                <li
                                  key={u.startIso}
                                  className="flex gap-3 border-t border-[#2E2621]/70 pt-1.5"
                                >
                                  <span className="shrink-0 tabular-nums text-[#A79E96]">
                                    {formatLocalTime(u.startIso)}
                                  </span>
                                  <span className="truncate text-[#F4EFEA]">
                                    {u.title}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-sm text-[#A79E96]">
                      No programme information for this channel.
                    </div>
                  )}

                  {/* Mobile Inline Guide + Watch Actions (placed right under channel info) */}
                  <div className="flex gap-2 pt-1.5 md:hidden">
                    <button
                      type="button"
                      onClick={() => setGuideOpen(true)}
                      className="min-h-[42px] rounded-md border border-[#2E2621] bg-[#14110F] px-4 py-2 text-sm font-medium text-[#F4EFEA] transition hover:border-[#E87A3B]"
                    >
                      Guide
                    </button>
                    <button
                      type="button"
                      disabled={!selectedChannel}
                      onClick={() => {
                        if (selectedChannel && !isSelectedOnAir) {
                          tuneChannel(selectedChannel);
                          playerWrapperRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "nearest",
                          });
                        }
                      }}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 truncate rounded-md bg-[#E87A3B] px-4 py-2 text-sm font-semibold text-[#160B04] disabled:opacity-50"
                    >
                      {!isSelectedOnAir && <Play className="h-3.5 w-3.5 shrink-0 fill-current" />}
                      <span className="truncate">
                        {isSelectedOnAir && onAirChannel
                          ? `On air: ${onAirChannel.name}`
                          : selectedChannel
                            ? `Watch ${selectedChannel.name}`
                            : "Watch"}
                      </span>
                    </button>
                  </div>

                  {/* Desktop Primary Action */}
                  <div className="hidden pt-1 md:flex">
                    <button
                      type="button"
                      onClick={() =>
                        isSelectedOnAir
                          ? setIsExpanded(true)
                          : tuneChannel(selectedChannel)
                      }
                      className="min-h-[46px] flex-1 rounded-md bg-[#E87A3B] px-4 py-2.5 text-sm font-semibold text-[#160B04] transition hover:bg-[#f08b52]"
                    >
                      {isSelectedOnAir
                        ? "Expand picture"
                        : `Watch ${selectedChannel.name}`}
                    </button>
                  </div>
                </>
              ) : null}
            </section>
          )}
        </div>

        {/* Category Bands + Dial / Mobile List */}
        <div className="pb-4 pt-3 md:py-5">
          <TunerCategoryBar
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={handleSelectCategory}
          />

          {loading ? (
            <div aria-busy="true" className="mt-3 space-y-3 px-3.5 md:px-7">
              <div className="flex gap-2 overflow-hidden">
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-md" />
                ))}
              </div>
              <div className="hidden gap-3 overflow-hidden md:flex">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="flex w-36 shrink-0 flex-col items-center gap-2 py-2">
                    <Skeleton className="h-[54px] w-[96px] rounded-md" />
                    <Skeleton className="h-4 w-12 rounded" />
                  </div>
                ))}
              </div>
              <div className="space-y-2 md:hidden">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 py-1.5">
                    <Skeleton className="h-5 w-10 rounded" />
                    <Skeleton className="h-8 w-14 rounded" />
                    <Skeleton className="h-4 flex-1 rounded" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <TunerDial
              channels={filteredChannels}
              selectedChannel={selectedChannel}
              onAirChannel={onAirChannel}
              epgByChannel={epgByChannel}
              onSelect={(ch) => {
                setSelectedChannel(ch);
                setDetailsOpen(false);
              }}
              onTune={tuneChannel}
              onShowAllChannels={() => handleSelectCategory("all")}
            />
          )}
        </div>
      </div>

      {/* Guide (EPG) Overlay */}
      <TunerGuide
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        channels={filteredChannels.length ? filteredChannels : allChannels}
        selectedChannel={selectedChannel}
        categoryLabel={activeCategoryName}
        epgByChannel={epgByChannel}
        onEnsureEpgForChannels={(ids) => void ensureEpgForChannels(ids)}
        onTuneChannel={tuneChannel}
      />
    </div>
  );
}
