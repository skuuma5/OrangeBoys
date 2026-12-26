"use client";

import * as React from "react";
import {
  AlertCircle,
  Cloud,
  ListVideo,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { findNextEpisodeInSeasons } from "@/lib/player/utils/episodes";
import { clampSeekTime } from "@/lib/player/utils/timeline-helpers";
import { PlayerEpisodesPanel } from "./player-episodes-panel";
import { PlayerMenus } from "./player-menus";
import { PlayerNextEpisode } from "./player-next-episode";
import { PlayerPauseOverlay } from "./player-pause-overlay";
import { PlayerTimeline, formatPlaybackTime } from "./player-timeline";
import {
  DEFAULT_SUBTITLE_SETTINGS,
  MOCK_AUDIO_TRACKS,
  MOCK_SOURCES,
  MOCK_SUBTITLES,
  getSubtitleInlineStyle,
  getSubtitleTextClass,
  type LiveChannelQuery,
  type LiveMediaQuery,
  type MockEpisode,
  type MockSeason,
  type MockSubtitleOption,
  type PlayerMediaMetadata,
  type PlayerMenuKind,
  type SubtitleAppearanceSettings,
} from "./player-types";
import { useHlsPlayback } from "./use-hls-playback";

export interface LiveTunerControls {
  channelNumber?: number;
  channelName: string;
  logoUrl?: string | null;
  onPrevChannel?: () => void;
  onNextChannel?: () => void;
  onLastChannel?: () => void;
  hasLastChannel?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  previousChannelName?: string;
}

interface OrangePlayerProps {
  metadata: PlayerMediaMetadata;
  initialTimeSeconds?: number;
  liveQuery?: LiveMediaQuery;
  liveChannel?: LiveChannelQuery;
  liveTuner?: LiveTunerControls;
  onSwitchToExternalServer?: () => void;
  externalServerLabel?: string;
  onProgressUpdate?: (
    currentTimeSeconds: number,
    durationSeconds: number,
    season?: number,
    episode?: number,
    force?: boolean
  ) => void;
}

const NEXT_EPISODE_COUNTDOWN_SEC = 5;

export function OrangePlayer({
  metadata,
  initialTimeSeconds = 742,
  liveQuery,
  liveChannel,
  liveTuner,
  onSwitchToExternalServer,
  externalServerLabel,
  onProgressUpdate,
}: OrangePlayerProps) {
  const [activeLiveQuery, setActiveLiveQuery] = React.useState<
    LiveMediaQuery | undefined
  >(liveQuery);
  React.useEffect(() => {
    setActiveLiveQuery(liveQuery);
  }, [liveQuery]);

  const isLiveMode = Boolean(activeLiveQuery || liveChannel);
  const isLiveChannel = metadata.mediaType === "live";
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hideTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Responsive player width ──────────────────────────────────────────────
  // Use the actual rendered container width (not the viewport) so an embedded
  // small player on a large screen still gets compact controls.
  const [playerWidth, setPlayerWidth] = React.useState<number>(9999);
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Seed immediately so first render is correct
    setPlayerWidth(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 0) setPlayerWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Narrow  < 480 px  → icon-only seek, no PiP, tight gaps
  // Medium  480–639   → show seek labels, still no PiP
  // Wide   ≥ 640 px  → full layout, PiP visible
  const isNarrow = playerWidth < 480;
  const isWide   = playerWidth >= 640;
  // ────────────────────────────────────────────────────────────────────────

  const live = useHlsPlayback(activeLiveQuery, liveChannel);

  const [activeSeason, setActiveSeason] = React.useState(
    metadata.seasonNumber ?? 1
  );
  const [activeEpisode, setActiveEpisode] = React.useState(
    metadata.episodeNumber ?? 1
  );
  const [activeEpisodeTitle, setActiveEpisodeTitle] = React.useState(
    metadata.episodeTitle
  );
  const [mockDuration, setMockDuration] = React.useState(
    metadata.durationSeconds
  );

  const [mockPlaying, setMockPlaying] = React.useState(false);
  const [mockTime, setMockTime] = React.useState(initialTimeSeconds);
  const [volume, setVolume] = React.useState(85);
  const [isMuted, setIsMuted] = React.useState(false);
  const [isVolumeOpen, setIsVolumeOpen] = React.useState(false);
  const [playbackSpeed, setPlaybackSpeed] = React.useState(1);
  const [mockQuality, setMockQuality] = React.useState("Auto");
  const [seekSeconds, setSeekSeconds] = React.useState(10);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [isPipMock, setIsPipMock] = React.useState(false);

  const [mockSourceId, setMockSourceId] = React.useState(MOCK_SOURCES[0].id);
  const [uploadedSubtitles, setUploadedSubtitles] = React.useState<MockSubtitleOption[]>([]);
  const [mockSubtitleId, setMockSubtitleId] = React.useState<string>("en");
  const [mockAudioId, setMockAudioId] = React.useState(MOCK_AUDIO_TRACKS[0].id);
  const [subtitleSettings, setSubtitleSettings] =
    React.useState<SubtitleAppearanceSettings>(DEFAULT_SUBTITLE_SETTINGS);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("orangeboys_subtitle_settings_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SubtitleAppearanceSettings>;
        setSubtitleSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateSubtitleSettings = React.useCallback(
    (next: SubtitleAppearanceSettings) => {
      setSubtitleSettings(next);
      try {
        window.localStorage.setItem(
          "orangeboys_subtitle_settings_v1",
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  const [activeMenu, setActiveMenu] = React.useState<PlayerMenuKind>("none");
  const [controlsVisible, setControlsVisible] = React.useState(true);
  const [isTimelineDragging, setIsTimelineDragging] = React.useState(false);
  const [hoverTime, setHoverTime] = React.useState<number | null>(null);

  const [nextEpisodeDismissed, setNextEpisodeDismissed] = React.useState(false);
  const [nextCountdown, setNextCountdown] = React.useState(
    NEXT_EPISODE_COUNTDOWN_SEC
  );
  const [liveSeasons, setLiveSeasons] = React.useState<MockSeason[]>([]);
  const [loadingSeason, setLoadingSeason] = React.useState(false);
  const fetchedSeasonKeysRef = React.useRef<Set<string>>(new Set());

  const fetchSeasonEpisodes = React.useCallback(
    async (tmdbId: string, seasonNum: number, includeSeasons: boolean) => {
      const cacheKey = `${tmdbId}:${seasonNum}`;
      if (fetchedSeasonKeysRef.current.has(cacheKey)) return;
      fetchedSeasonKeysRef.current.add(cacheKey);
      setLoadingSeason(true);
      try {
        const params = new URLSearchParams({
          tmdbId,
          season: String(seasonNum),
          includeSeasons: includeSeasons ? "true" : "false",
        });
        const res = await fetch(`/api/player/season?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          seasonNumber: number;
          label?: string;
          episodes?: MockEpisode[];
          availableSeasons?: Array<{ seasonNumber: number; label: string }>;
        };

        setLiveSeasons((prev) => {
          const map = new Map<number, MockSeason>();
          for (const s of prev) map.set(s.seasonNumber, s);
          if (Array.isArray(data.availableSeasons)) {
            for (const avail of data.availableSeasons) {
              if (!map.has(avail.seasonNumber)) {
                map.set(avail.seasonNumber, {
                  seasonNumber: avail.seasonNumber,
                  label: avail.label,
                  episodes: [],
                });
              }
            }
          }
          map.set(seasonNum, {
            seasonNumber: seasonNum,
            label: data.label || `Season ${seasonNum}`,
            episodes: Array.isArray(data.episodes) ? data.episodes : [],
          });
          return Array.from(map.values()).sort(
            (a, b) => a.seasonNumber - b.seasonNumber
          );
        });
      } catch {
        fetchedSeasonKeysRef.current.delete(cacheKey);
      } finally {
        setLoadingSeason(false);
      }
    },
    []
  );

  // Reset cached seasons when switching to a different TMDB series
  React.useEffect(() => {
    fetchedSeasonKeysRef.current.clear();
    setLiveSeasons([]);
  }, [activeLiveQuery?.tmdbId, metadata.mediaType]);

  // Fetch active season + season list in live series mode
  React.useEffect(() => {
    if (
      !isLiveMode ||
      metadata.mediaType !== "series" ||
      !activeLiveQuery?.tmdbId
    ) {
      return;
    }
    void fetchSeasonEpisodes(activeLiveQuery.tmdbId, activeSeason, true);
  }, [
    isLiveMode,
    metadata.mediaType,
    activeLiveQuery?.tmdbId,
    activeSeason,
    fetchSeasonEpisodes,
  ]);

  // Sync muted UI when browser autoplay fallback mutes video
  React.useEffect(() => {
    if (isLiveMode && live.autoplayMutedNotice) {
      setIsMuted(true);
    }
  }, [isLiveMode, live.autoplayMutedNotice]);

  // Sync when switching between Movie and Series metadata
  React.useEffect(() => {
    setMockPlaying(false);
    setActiveSeason(metadata.seasonNumber ?? 1);
    setActiveEpisode(metadata.episodeNumber ?? 1);
    setActiveEpisodeTitle(metadata.episodeTitle);
    setMockDuration(metadata.durationSeconds);
    setMockTime(Math.min(initialTimeSeconds, metadata.durationSeconds - 30));
    setActiveMenu("none");
    setNextEpisodeDismissed(false);
    setNextCountdown(NEXT_EPISODE_COUNTDOWN_SEC);
  }, [
    metadata.mediaType,
    metadata.title,
    metadata.seasonNumber,
    metadata.episodeNumber,
    metadata.episodeTitle,
    metadata.durationSeconds,
    initialTimeSeconds,
  ]);

  const isPlaying = isLiveMode ? live.isPlaying : mockPlaying;
  const currentTime = isLiveMode ? live.currentTime : mockTime;
  const activeDuration = isLiveMode
    ? Math.max(1, live.duration || metadata.durationSeconds)
    : mockDuration;
  const bufferedTime = isLiveMode
    ? live.bufferedTime
    : Math.min(activeDuration, currentTime + 180);

  const lastReportedProgressRef = React.useRef({
    key: "",
    currentTime: 0,
  });
  React.useEffect(() => {
    if (
      !isLiveMode ||
      !activeLiveQuery ||
      !onProgressUpdate ||
      live.status !== "ready" ||
      !Number.isFinite(live.duration) ||
      live.duration <= 0 ||
      !Number.isFinite(currentTime) ||
      currentTime <= 0
    ) {
      return;
    }

    const key =
      metadata.mediaType === "series"
        ? `${activeLiveQuery.tmdbId}:${activeSeason}:${activeEpisode}`
        : `${activeLiveQuery.tmdbId}:movie`;
    const previous = lastReportedProgressRef.current;
    if (previous.key !== key) {
      lastReportedProgressRef.current = { key, currentTime };
      return;
    }
    const force = !isPlaying;
    const movedBackward = currentTime < previous.currentTime;
    if (
      currentTime <= previous.currentTime &&
      !movedBackward
    ) {
      return;
    }
    if (
      !force &&
      !movedBackward &&
      currentTime - previous.currentTime < 10
    ) {
      return;
    }

    lastReportedProgressRef.current = { key, currentTime };
    onProgressUpdate(
      currentTime,
      live.duration,
      metadata.mediaType === "series" ? activeSeason : undefined,
      metadata.mediaType === "series" ? activeEpisode : undefined,
      force
    );
  }, [
    activeEpisode,
    activeLiveQuery,
    activeSeason,
    currentTime,
    isLiveMode,
    isPlaying,
    live.duration,
    metadata.mediaType,
    onProgressUpdate,
  ]);

  const effectiveSeasons = React.useMemo(() => {
    if (isLiveMode && liveSeasons.length > 0) return liveSeasons;
    return metadata.seasons ?? [];
  }, [isLiveMode, liveSeasons, metadata.seasons]);

  // Prefetch next season when on the last episode of the current season (for season-boundary Next Episode)
  React.useEffect(() => {
    if (
      !isLiveMode ||
      metadata.mediaType !== "series" ||
      !activeLiveQuery?.tmdbId ||
      liveSeasons.length === 0
    ) {
      return;
    }
    const currentSeasonObj = liveSeasons.find(
      (s) => s.seasonNumber === activeSeason
    );
    if (!currentSeasonObj || currentSeasonObj.episodes.length === 0) return;
    const maxEp = Math.max(
      ...currentSeasonObj.episodes.map((e) => e.episodeNumber)
    );
    if (activeEpisode >= maxEp) {
      const nextSeasonObj = liveSeasons.find(
        (s) => s.seasonNumber > activeSeason
      );
      if (nextSeasonObj && nextSeasonObj.episodes.length === 0) {
        void fetchSeasonEpisodes(
          activeLiveQuery.tmdbId,
          nextSeasonObj.seasonNumber,
          false
        );
      }
    }
  }, [
    isLiveMode,
    metadata.mediaType,
    activeLiveQuery?.tmdbId,
    liveSeasons,
    activeSeason,
    activeEpisode,
    fetchSeasonEpisodes,
  ]);

  const effectiveMetadata: PlayerMediaMetadata = React.useMemo(
    () => ({
      ...metadata,
      seasonNumber: activeSeason,
      episodeNumber: activeEpisode,
      episodeTitle: activeEpisodeTitle,
      durationSeconds: activeDuration,
      seasons: effectiveSeasons,
    }),
    [
      metadata,
      activeSeason,
      activeEpisode,
      activeEpisodeTitle,
      activeDuration,
      effectiveSeasons,
    ]
  );

  const nextEpisode = React.useMemo(
    () =>
      findNextEpisodeInSeasons(effectiveSeasons, activeSeason, activeEpisode),
    [effectiveSeasons, activeSeason, activeEpisode]
  );

  const isAtEnd = activeDuration > 0 && currentTime >= activeDuration;
  const showNextEpisodeOverlay =
    metadata.mediaType === "series" &&
    isAtEnd &&
    Boolean(nextEpisode) &&
    !nextEpisodeDismissed &&
    !(isLiveMode && live.status === "loading");

  const switchToEpisode = React.useCallback(
    (ep: MockEpisode) => {
      setActiveSeason(ep.seasonNumber);
      setActiveEpisode(ep.episodeNumber);
      setActiveEpisodeTitle(ep.title);
      setMockDuration(ep.durationSeconds);
      setMockTime(0);
      setNextEpisodeDismissed(false);
      setNextCountdown(NEXT_EPISODE_COUNTDOWN_SEC);
      setActiveMenu("none");
      if (isLiveMode) {
        setActiveLiveQuery((prev) =>
          prev
            ? {
                ...prev,
                season: ep.seasonNumber,
                episode: ep.episodeNumber,
              }
            : prev
        );
      } else {
        setMockPlaying(true);
      }
    },
    [isLiveMode]
  );

  // Mock playback clock
  React.useEffect(() => {
    if (isLiveMode || !mockPlaying || isTimelineDragging) return;
    const interval = setInterval(() => {
      setMockTime((prev) => {
        const next = prev + 0.25 * playbackSpeed;
        if (next >= mockDuration) {
          setMockPlaying(false);
          setNextEpisodeDismissed(false);
          setNextCountdown(NEXT_EPISODE_COUNTDOWN_SEC);
          return mockDuration;
        }
        return next;
      });
    }, 250);
    return () => clearInterval(interval);
  }, [isLiveMode, mockPlaying, isTimelineDragging, playbackSpeed, mockDuration]);

  // Next episode countdown timer
  React.useEffect(() => {
    if (!showNextEpisodeOverlay || !nextEpisode) return;
    if (nextCountdown <= 0) {
      switchToEpisode(nextEpisode);
      return;
    }
    const timer = setTimeout(() => {
      setNextCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [showNextEpisodeOverlay, nextCountdown, nextEpisode, switchToEpisode]);

  // Sync fullscreen state
  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const bumpControlsVisibility = React.useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 5000);
  }, []);

  React.useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const togglePlay = React.useCallback(() => {
    if (isLiveMode) {
      if (live.status === "error" || live.status === "loading") return;
      if (live.isPlaying) {
        live.pause();
      } else {
        if (isAtEnd) live.seek(0);
        live.play();
      }
    } else {
      if (isAtEnd) {
        setMockTime(0);
        setNextEpisodeDismissed(false);
        setMockPlaying(true);
      } else {
        setMockPlaying((prev) => !prev);
      }
    }
    bumpControlsVisibility();
  }, [isLiveMode, live, isAtEnd, bumpControlsVisibility]);

  const seekTo = React.useCallback(
    (timeSeconds: number) => {
      const clamped = clampSeekTime(
        timeSeconds,
        activeDuration,
        isLiveMode ? live.seekableRange : undefined
      );
      if (clamped === null) return;
      if (clamped < activeDuration) setNextEpisodeDismissed(false);
      if (isLiveMode) {
        live.seek(clamped);
      } else {
        setMockTime(clamped);
      }
      bumpControlsVisibility();
    },
    [activeDuration, isLiveMode, live, bumpControlsVisibility]
  );

  const seekBy = React.useCallback(
    (delta: number) => {
      seekTo(currentTime + delta);
    },
    [currentTime, seekTo]
  );

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const muted = nextVol === 0;
    setIsMuted(muted);
    if (isLiveMode) {
      live.setVolume(nextVol);
      live.setMuted(muted);
      if (!muted) live.clearAutoplayMutedNotice();
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    setIsVolumeOpen(true);
    if (isLiveMode) {
      live.setMuted(nextMuted);
      if (!nextMuted) live.clearAutoplayMutedNotice();
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (isLiveMode) {
      live.setPlaybackRate(speed);
    }
  };

  const toggleFullscreen = React.useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in restricted embeds
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    switch (e.key.toLowerCase()) {
      case " ":
      case "k":
        e.preventDefault();
        togglePlay();
        break;
      case "arrowleft":
      case "j":
        e.preventDefault();
        seekBy(-seekSeconds);
        break;
      case "arrowright":
      case "l":
        e.preventDefault();
        seekBy(seekSeconds);
        break;
      case "m":
        e.preventDefault();
        handleToggleMute();
        break;
      case "f":
        e.preventDefault();
        toggleFullscreen();
        break;
      case "escape":
        setActiveMenu("none");
        break;
    }
  };

  const handleUploadMockSubtitle = (fileName: string) => {
    const format = fileName.toLowerCase().endsWith(".srt") ? "SRT" : "VTT";
    const id = `uploaded-${Date.now()}`;
    const label = fileName.replace(/\.(srt|vtt)$/i, "");
    setUploadedSubtitles((prev) => [
      ...prev,
      {
        id,
        language: "custom",
        label,
        format,
        dir: "ltr",
        sampleText: `[${label}] Uploaded subtitle preview.`,
        isUploaded: true,
      },
    ]);
    if (isLiveMode) {
      live.selectSubtitle(id);
    } else {
      setMockSubtitleId(id);
    }
  };

  const allSubtitles = React.useMemo(
    () =>
      isLiveMode
        ? [...live.subtitles, ...uploadedSubtitles]
        : [...MOCK_SUBTITLES, ...uploadedSubtitles],
    [isLiveMode, live.subtitles, uploadedSubtitles]
  );

  const activeSubtitleId = isLiveMode ? live.selectedSubtitleId : mockSubtitleId;
  const activeSubtitle = allSubtitles.find((s) => s.id === activeSubtitleId);

  // Playback subtitle state (strictly time-based with delayMs) and timeline hover preview state (separate)
  const effectivePlaybackSubTime = currentTime - subtitleSettings.delayMs / 1000;
  const displayedSubtitleText = React.useMemo(() => {
    if (activeSubtitleId === "off" || !activeSubtitle) return null;
    if (isLiveMode) {
      return live.getCueAtTime(effectivePlaybackSubTime);
    }
    return activeSubtitle.sampleText;
  }, [activeSubtitleId, activeSubtitle, isLiveMode, live, effectivePlaybackSubTime]);

  const scrubPreviewTime = hoverTime;
  const timelinePreviewSubtitleText = React.useMemo(() => {
    if (
      scrubPreviewTime === null ||
      activeSubtitleId === "off" ||
      !activeSubtitle ||
      !isLiveMode
    ) {
      return null;
    }
    return live.getCueAtTime(scrubPreviewTime - subtitleSettings.delayMs / 1000);
  }, [
    scrubPreviewTime,
    activeSubtitleId,
    activeSubtitle,
    isLiveMode,
    live,
    subtitleSettings.delayMs,
  ]);

  const sourcesList = isLiveMode
    ? live.sources.length > 0
      ? live.sources
      : MOCK_SOURCES
    : MOCK_SOURCES;

  const audioList = isLiveMode
    ? live.audioTracks.length > 0
      ? live.audioTracks
      : [{ id: "0", language: "en", label: "Default Audio", channels: "HLS" }]
    : MOCK_AUDIO_TRACKS;

  const showChrome =
    !isPlaying || controlsVisible || activeMenu !== "none" || isTimelineDragging;

  const rawBottomPercent =
    typeof subtitleSettings.positionPercent === "number"
      ? subtitleSettings.positionPercent
      : subtitleSettings.position === "top"
        ? 80
        : subtitleSettings.position === "lower-third"
          ? 20
          : 10;
  // Keep subtitles safely above the bottom control bar when chrome is visible
  const subtitleBottomPercent = showChrome
    ? Math.min(85, Math.max(18, rawBottomPercent))
    : Math.min(85, Math.max(6, rawBottomPercent));

  const topSubtitleText =
    metadata.mediaType === "series"
      ? `S${activeSeason}:E${activeEpisode}${activeEpisodeTitle ? ` • ${activeEpisodeTitle}` : ""}`
      : null;

  const showLiveLoading =
    isLiveMode && (live.status === "loading" || live.status === "buffering");
  const showLiveError = isLiveMode && live.status === "error";

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={bumpControlsVisibility}
      onMouseLeave={() => {
        setIsVolumeOpen(false);
        setHoverTime(null);
        if (isPlaying && activeMenu === "none") setControlsVisible(false);
      }}
      className={`relative w-full overflow-hidden bg-black text-white select-none focus:outline-none ${
        isFullscreen
          ? "h-screen w-screen rounded-none"
          : "aspect-video rounded-2xl border border-white/10 shadow-2xl"
      }`}
      aria-label={`${metadata.title} custom video player`}
    >
      {/* Video / Mock Viewport */}
      <div
        className="absolute inset-0 cursor-pointer overflow-hidden bg-zinc-950"
        onClick={() => {
          if (activeMenu !== "none") {
            setActiveMenu("none");
            return;
          }
          togglePlay();
        }}
      >
        {isLiveMode ? (
          <video
            ref={live.videoRef}
            playsInline
            crossOrigin={
              live.activeSourceFormat === "mp4" && !live.activeSourceSupportsCors
                ? undefined
                : "anonymous"
            }
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <>
            {metadata.backdropUrl && (
              <img
                src={metadata.backdropUrl}
                alt=""
                className={`h-full w-full object-cover transition-transform duration-1000 ${
                  isPlaying ? "scale-[1.03] opacity-55" : "scale-100 opacity-35"
                }`}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/65" />
          </>
        )}

        {/* Subtle PiP UI mock badge */}
        {isPipMock && (
          <div className="absolute right-4 top-4 z-20 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white/80 backdrop-blur-md">
            Picture-in-Picture (Mock)
          </div>
        )}

        {/* Muted Autoplay Fallback Pill */}
        {isLiveMode && live.autoplayMutedNotice && isMuted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleMute();
            }}
            className="absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-black"
          >
            <VolumeX className="h-3.5 w-3.5" />
            <span>Muted autoplay • Click to unmute</span>
          </button>
        )}

        {/* Live / Scrubbed / Mock Subtitle Overlay */}
        {activeSubtitleId !== "off" &&
          activeSubtitle &&
          displayedSubtitleText &&
          !showNextEpisodeOverlay && (
            <div
              style={{ bottom: `${subtitleBottomPercent}%` }}
              className="pointer-events-none absolute inset-x-0 z-10 flex justify-center px-6 text-center transition-[bottom] duration-200"
            >
              <span
                dir={activeSubtitle.dir ?? "ltr"}
                style={{
                  ...getSubtitleInlineStyle(subtitleSettings),
                  unicodeBidi: "plaintext",
                }}
                className={`max-w-2xl whitespace-pre-line rounded px-3 py-1 leading-snug ${getSubtitleTextClass(
                  subtitleSettings
                )}`}
              >
                {displayedSubtitleText}
              </span>
            </div>
          )}
      </div>

      {/* Channel Bug (top-right) for Live Tuner */}
      {liveTuner && (
        <div className="pointer-events-none absolute right-3.5 top-3.5 z-10 opacity-90">
          {liveTuner.logoUrl ? (
            <div className="flex h-8 w-14 items-center justify-center overflow-hidden">
              <img
                src={liveTuner.logoUrl}
                alt={liveTuner.channelName}
                className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
              />
            </div>
          ) : (
            <div className="flex h-8 min-w-[2.5rem] items-center justify-center px-1 text-xs font-bold text-[#F4EFEA] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {liveTuner.channelNumber ?? "TV"}
            </div>
          )}
        </div>
      )}

      {/* Loading / Buffering / Tuning Sweep Overlay */}
      {showLiveLoading && (
        liveTuner && live.status === "loading" ? (
          <div className="pointer-events-none absolute inset-0 z-15 flex flex-col items-center justify-center gap-2.5 bg-[#0B0A09]/95 p-5 text-center">
            <div
              className="pointer-events-none absolute inset-x-0 h-[3px] bg-[#ED773C] shadow-[0_0_24px_6px_rgba(237,119,60,0.5)] motion-reduce:hidden"
              style={{ animation: "tuner-sweep 0.7s ease-in-out infinite alternate" }}
            />
            {liveTuner.logoUrl ? (
              <div className="flex h-14 w-24 items-center justify-center overflow-hidden rounded-md border border-[#2E2621] bg-[#14110F] p-2">
                <img
                  src={liveTuner.logoUrl}
                  alt={liveTuner.channelName}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex h-14 w-24 items-center justify-center rounded-md border border-[#2E2621] bg-[#14110F] text-lg font-bold text-[#ED773C]">
                {liveTuner.channelNumber ?? "TV"}
              </div>
            )}
            <b className="text-sm font-semibold text-[#F4EFEA]">
              Tuning {liveTuner.channelNumber ?? ""} {liveTuner.channelName}
            </b>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0 z-15 flex items-center justify-center bg-black/45">
            <div className="flex items-center gap-3 rounded-full border border-white/15 bg-black/75 px-4 py-2 text-xs font-medium text-white/85 backdrop-blur-md">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-white" />
              <span>
                {live.status === "buffering" ? "Buffering..." : "Loading stream..."}
              </span>
            </div>
          </div>
        )
      )}

      {/* Error & Retry Overlay */}
      {showLiveError && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0B0A09]/95 px-6 text-center"
          onClick={(e) => e.stopPropagation()}
        >
          {liveTuner ? (
            <>
              <h3 className="text-base font-bold text-[#F4EFEA] sm:text-lg">
                This channel is off air
              </h3>
              <p className="mt-1 text-xs text-[#A79E96] sm:text-sm">
                The stream isn&apos;t responding.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {liveTuner.hasLastChannel && liveTuner.onLastChannel && (
                  <button
                    type="button"
                    onClick={liveTuner.onLastChannel}
                    className="min-h-[40px] rounded-md bg-[#ED773C] px-4 py-2 text-xs font-semibold text-[#160B04] transition hover:bg-[#ff8a4f]"
                  >
                    Back to {liveTuner.previousChannelName || "previous channel"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={live.retry}
                  className="min-h-[40px] rounded-md border border-[#2E2621] bg-transparent px-4 py-2 text-xs font-medium text-[#F4EFEA] transition hover:border-[#ED773C]"
                >
                  Retry
                </button>
              </div>
            </>
          ) : (
            <>
              <AlertCircle className="h-9 w-9 text-white/75" />
              <p className="mt-3 max-w-md text-sm font-medium text-white">
                {live.errorMessage || "Unable to play this stream."}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={live.retry}
                  className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
                >
                  Retry
                </button>
                {live.sources.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveMenu("sources")}
                    className="rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-white/85 transition hover:bg-white/10"
                  >
                    Switch Source
                  </button>
                )}
                {onSwitchToExternalServer && (
                  <button
                    type="button"
                    onClick={onSwitchToExternalServer}
                    className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/20"
                  >
                    Use {externalServerLabel || "Server 1"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Top Bar: Netflix-Style Title (Center) — hidden on narrow/mobile screens for clean playback */}
      {isWide && (
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 hidden items-start justify-center px-4 pt-3.5 transition-opacity duration-300 sm:flex sm:px-6 sm:pt-4 ${
            showChrome ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="flex max-w-md flex-col items-center text-center">
            <p className="w-full truncate text-xs font-semibold tracking-wide text-white/90 sm:text-sm drop-shadow">
              {metadata.title}
            </p>
            {topSubtitleText && (
              <p className="w-full truncate text-[11px] font-normal text-white/60">
                {topSubtitleText}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Left-Aligned Pause Overlay — hidden on narrow/mobile screens */}
      <PlayerPauseOverlay
        visible={
          !isPlaying &&
          !showNextEpisodeOverlay &&
          !showLiveLoading &&
          !showLiveError &&
          isWide
        }
        metadata={effectiveMetadata}
        onResume={togglePlay}
      />

      {/* Series Next Episode Overlay */}
      <PlayerNextEpisode
        visible={showNextEpisodeOverlay}
        nextEpisode={nextEpisode}
        countdownSeconds={nextCountdown}
        onPlayNow={() => {
          if (nextEpisode) switchToEpisode(nextEpisode);
        }}
        onCancel={() => setNextEpisodeDismissed(true)}
      />

      {/* Series Episodes Panel */}
      {metadata.mediaType === "series" && effectiveSeasons.length > 0 && (
        <PlayerEpisodesPanel
          visible={activeMenu === "episodes"}
          seasons={effectiveSeasons}
          currentSeasonNumber={activeSeason}
          currentEpisodeNumber={activeEpisode}
          onSelectEpisode={switchToEpisode}
          onSeasonChange={(seasonNum) => {
            if (isLiveMode && activeLiveQuery?.tmdbId) {
              void fetchSeasonEpisodes(activeLiveQuery.tmdbId, seasonNum, false);
            }
          }}
          loadingSeason={loadingSeason}
          onClose={() => setActiveMenu("none")}
        />
      )}

      {/* Menus (Sources, Subtitles/Audio, Settings) */}
      <PlayerMenus
        activeMenu={activeMenu}
        onClose={() => setActiveMenu("none")}
        sources={sourcesList}
        selectedSourceId={isLiveMode ? live.selectedSourceId : mockSourceId}
        onSelectSource={(id) => {
          if (isLiveMode) live.selectSource(id);
          else setMockSourceId(id);
        }}
        subtitles={allSubtitles}
        selectedSubtitleId={activeSubtitleId}
        onSelectSubtitle={(id) => {
          if (isLiveMode) live.selectSubtitle(id);
          else setMockSubtitleId(id);
        }}
        onUploadMockSubtitle={handleUploadMockSubtitle}
        audioTracks={audioList}
        selectedAudioId={isLiveMode ? live.selectedAudioId : mockAudioId}
        onSelectAudio={(id) => {
          if (isLiveMode) live.selectAudio(id);
          else setMockAudioId(id);
        }}
        playbackSpeed={playbackSpeed}
        onSelectSpeed={handleSpeedChange}
        quality={mockQuality}
        onSelectQuality={setMockQuality}
        qualityLevels={isLiveMode ? live.qualityLevels : undefined}
        selectedQualityIndex={isLiveMode ? live.selectedQualityIndex : -1}
        onSelectQualityIndex={isLiveMode ? live.selectQuality : undefined}
        isLiveMode={isLiveMode}
        isLiveChannel={isLiveChannel}
        seekSeconds={seekSeconds}
        onSelectSeekSeconds={setSeekSeconds}
        subtitleSettings={subtitleSettings}
        onUpdateSubtitleSettings={updateSubtitleSettings}
      />

      {/* Bottom Controls Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/70 to-transparent pt-10 transition-opacity duration-300 ${
          isNarrow ? "px-2 pb-2" : "px-3 pb-3 sm:px-5 sm:pb-4"
        } ${
          showChrome ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
        style={isFullscreen ? { paddingBottom: "env(safe-area-inset-bottom, 12px)" } : undefined}
      >
        {/* Separate Timeline Hover / Scrub Subtitle Preview */}
        {timelinePreviewSubtitleText && activeSubtitle && (
          <div className="pointer-events-none mb-2 flex justify-center px-4 text-center">
            <span
              dir={activeSubtitle.dir ?? "ltr"}
              style={{
                ...getSubtitleInlineStyle(subtitleSettings),
                unicodeBidi: "plaintext",
              }}
              className="max-w-xl whitespace-pre-line rounded px-2.5 py-1 text-xs leading-snug text-white shadow-lg"
            >
              {timelinePreviewSubtitleText}
            </span>
          </div>
        )}

        {!isLiveChannel && (
          <PlayerTimeline
            currentTime={currentTime}
            duration={activeDuration}
            bufferedTime={bufferedTime}
            seekableRange={isLiveMode ? live.seekableRange : undefined}
            isLiveStream={isLiveMode ? live.isLiveStream : false}
            onSeek={seekTo}
            onDragStateChange={setIsTimelineDragging}
            onHoverTimeChange={setHoverTime}
          />
        )}

        <div className={`mt-1.5 flex items-center justify-between ${isNarrow ? "gap-0.5" : "gap-2"}`}>
          {/* Left Controls */}
          <div className={`flex items-center ${isNarrow ? "gap-0.5" : "gap-1 sm:gap-2"}`}>
            <ControlButton
              label={isPlaying ? "Pause" : "Play"}
              onClick={togglePlay}
              narrow={isNarrow}
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current" />
              )}
            </ControlButton>

            {isLiveChannel && (
              <span className="inline-flex items-center gap-1.5 rounded bg-[#ED773C] px-2 py-0.5 text-[11px] font-bold tracking-wider text-[#160B04]">
                LIVE
              </span>
            )}

            {liveTuner && isWide && (
              <span className="max-w-[200px] truncate text-xs font-medium text-[#F4EFEA]">
                {liveTuner.channelNumber ? `${liveTuner.channelNumber} · ` : ""}
                {liveTuner.channelName}
              </span>
            )}

            {liveTuner?.onPrevChannel && (
              <button
                type="button"
                aria-label="Previous channel"
                onClick={liveTuner.onPrevChannel}
                className="min-h-[34px] rounded-md border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-medium text-white transition hover:border-[#ED773C]"
              >
                CH −
              </button>
            )}

            {liveTuner?.onNextChannel && (
              <button
                type="button"
                aria-label="Next channel"
                onClick={liveTuner.onNextChannel}
                className="min-h-[34px] rounded-md border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-medium text-white transition hover:border-[#ED773C]"
              >
                CH +
              </button>
            )}

            {liveTuner?.onLastChannel && (
              <button
                type="button"
                aria-label="Last channel"
                disabled={!liveTuner.hasLastChannel}
                onClick={liveTuner.onLastChannel}
                className="min-h-[34px] rounded-md border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-medium text-white transition hover:border-[#ED773C] disabled:opacity-40"
              >
                Last
              </button>
            )}

            {/* Seek back — hidden for Live TV */}
            {!isLiveChannel && (
              <button
                type="button"
                aria-label={`Seek back ${seekSeconds} seconds`}
                title={`Seek back ${seekSeconds}s`}
                onClick={() => seekBy(-seekSeconds)}
                className={`flex items-center gap-1 rounded-full text-white/85 transition hover:bg-white/10 hover:text-white active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                  isNarrow
                    ? "h-9 w-9 justify-center px-0"
                    : "h-9 px-2 sm:h-10 sm:px-2.5"
                }`}
              >
                <RotateCcw className={`${isNarrow ? "h-4 w-4" : "h-4 w-4 sm:h-[18px] sm:w-[18px]"}`} />
                {!isNarrow && (
                  <span className="text-[11px] font-semibold tabular-nums">
                    {seekSeconds}
                  </span>
                )}
              </button>
            )}

            {/* Seek forward — hidden for Live TV */}
            {!isLiveChannel && (
              <button
                type="button"
                aria-label={`Seek forward ${seekSeconds} seconds`}
                title={`Seek forward ${seekSeconds}s`}
                onClick={() => seekBy(seekSeconds)}
                className={`flex items-center gap-1 rounded-full text-white/85 transition hover:bg-white/10 hover:text-white active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                  isNarrow
                    ? "h-9 w-9 justify-center px-0"
                    : "h-9 px-2 sm:h-10 sm:px-2.5"
                }`}
              >
                <RotateCw className={`${isNarrow ? "h-4 w-4" : "h-4 w-4 sm:h-[18px] sm:w-[18px]"}`} />
                {!isNarrow && (
                  <span className="text-[11px] font-semibold tabular-nums">
                    {seekSeconds}
                  </span>
                )}
              </button>
            )}

            {/* Volume — hide slider expand on narrow to save space */}
            <div
              className="flex items-center"
              onMouseEnter={() => !isNarrow && setIsVolumeOpen(true)}
              onMouseLeave={() => setIsVolumeOpen(false)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsVolumeOpen(false);
                }
              }}
            >
              <ControlButton
                label={isMuted || volume === 0 ? "Unmute" : "Mute"}
                onClick={handleToggleMute}
                narrow={isNarrow}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : (
                  <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />
                )}
              </ControlButton>
              {/* Slider only on wider players */}
              {!isNarrow && (
                <div
                  className={`flex items-center overflow-hidden transition-all duration-200 ${
                    isVolumeOpen ? "ml-1.5 w-16 opacity-100 sm:w-20" : "w-0 opacity-0"
                  }`}
                >
                  <input
                    aria-label="Volume"
                    type="range"
                    min={0}
                    max={100}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="h-1 w-full cursor-pointer accent-white"
                  />
                </div>
              )}
            </div>

            {/* Time display — hidden for Live TV */}
            {!isNarrow && !isLiveChannel && (
              <span className="ml-1 text-xs font-medium tabular-nums text-white/80 sm:text-sm">
                {formatPlaybackTime(currentTime)}
                <span className="text-white/40">
                  {" "}
                  / {formatPlaybackTime(activeDuration)}
                </span>
              </span>
            )}
          </div>

          {/* Right Controls */}
          <div className={`flex items-center ${isNarrow ? "gap-0" : "gap-0.5 sm:gap-1.5"}`}>
            {metadata.mediaType === "series" &&
              (effectiveSeasons.length > 0 || isLiveMode) && (
              <ControlButton
                label="Episodes"
                active={activeMenu === "episodes"}
                onClick={() =>
                  setActiveMenu((prev) =>
                    prev === "episodes" ? "none" : "episodes"
                  )
                }
                narrow={isNarrow}
              >
                <ListVideo className="h-4 w-4 sm:h-5 sm:w-5" />
              </ControlButton>
            )}

            {/* Sources — hide on narrowest screens to free space */}
            {!isNarrow && (
              <ControlButton
                label="Sources and servers"
                active={activeMenu === "sources"}
                onClick={() =>
                  setActiveMenu((prev) => (prev === "sources" ? "none" : "sources"))
                }
              >
                <Cloud className="h-4 w-4 sm:h-5 sm:w-5" />
              </ControlButton>
            )}

            {!isLiveChannel && (
              <ControlButton
                label="Subtitles and audio"
                active={activeMenu === "subtitles"}
                onClick={() =>
                  setActiveMenu((prev) =>
                    prev === "subtitles" ? "none" : "subtitles"
                  )
                }
                narrow={isNarrow}
              >
                <Subtitles className="h-4 w-4 sm:h-5 sm:w-5" />
              </ControlButton>
            )}

            <ControlButton
              label="Player settings"
              active={activeMenu === "settings"}
              onClick={() =>
                setActiveMenu((prev) =>
                  prev === "settings" ? "none" : "settings"
                )
              }
              narrow={isNarrow}
            >
              <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
            </ControlButton>

            {/* PiP — hidden on narrow players, visible when enough space */}
            {isWide && (
              <ControlButton
                label="Picture-in-Picture (Mock)"
                active={isPipMock}
                onClick={() => setIsPipMock((prev) => !prev)}
              >
                <PictureInPicture2 className="h-4 w-4 sm:h-5 sm:w-5" />
              </ControlButton>
            )}

            {/* Expand (Theater) for Live Tuner */}
            {liveTuner?.onToggleExpand && isWide && (
              <button
                type="button"
                onClick={liveTuner.onToggleExpand}
                className="min-h-[34px] rounded-md border border-white/20 bg-black/60 px-2.5 py-1 text-xs font-medium text-white transition hover:border-[#ED773C]"
              >
                {liveTuner.isExpanded ? "Shrink" : "Expand"}
              </button>
            )}

            {/* Fullscreen — ALWAYS visible, never hidden */}
            <ControlButton
              label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={toggleFullscreen}
              narrow={isNarrow}
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <Maximize className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </ControlButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  label,
  active = false,
  onClick,
  children,
  narrow = false,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  /** When true, use a square touch-friendly size optimised for narrow players */
  narrow?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
        narrow ? "h-9 w-9" : "h-8 w-8 sm:h-9 sm:w-9"
      } ${
        active
          ? "bg-white/20 text-white"
          : "text-white/80 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}
