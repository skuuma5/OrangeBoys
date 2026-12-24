"use client";

import * as React from "react";
import type Hls from "hls.js";
import type {
  AggregationResponse,
  SubtitleTrack,
  ValidatedSource,
} from "@/lib/player/types";
import { attemptAutoplay } from "@/lib/player/utils/playback-helpers";
import {
  clampSeekTime,
  type SeekableRange,
} from "@/lib/player/utils/timeline-helpers";
import {
  findCueAtTime,
  parseVttCues,
  type SubtitleCue,
} from "@/lib/player/utils/vtt-cues";
import type {
  LiveChannelQuery,
  LiveMediaQuery,
  LiveQualityLevel,
  MockAudioOption,
  MockSourceOption,
  MockSubtitleOption,
} from "./player-types";

export type LivePlaybackStatus =
  | "idle"
  | "loading"
  | "ready"
  | "buffering"
  | "error";

export interface UseHlsPlaybackResult {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: LivePlaybackStatus;
  errorMessage: string | null;
  activeSourceFormat?: "hls" | "mp4" | "unknown";
  activeSourceSupportsCors: boolean;
  autoplayMutedNotice: boolean;
  clearAutoplayMutedNotice: () => void;
  sources: MockSourceOption[];
  selectedSourceId: string;
  selectSource: (id: string) => void;
  qualityLevels: LiveQualityLevel[];
  selectedQualityIndex: number;
  selectQuality: (index: number) => void;
  audioTracks: MockAudioOption[];
  selectedAudioId: string;
  selectAudio: (id: string) => void;
  subtitles: MockSubtitleOption[];
  selectedSubtitleId: string;
  selectSubtitle: (id: string) => void;
  activeCueText: string | null;
  getCueAtTime: (timeSeconds: number) => string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  bufferedTime: number;
  seekableRange: SeekableRange | null;
  isLiveStream: boolean;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol0to100: number) => void;
  setMuted: (muted: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  retry: () => void;
}

function isRtlLanguage(lang?: string, label?: string): boolean {
  const combined = `${lang || ""} ${label || ""}`.toLowerCase();
  return (
    /\b(ar|ara|arabic|he|heb|hebrew|fa|per|persian|ur|urd|urdu)\b/.test(
      combined
    ) || /العربية/.test(label || "")
  );
}

function mapValidatedSources(items: ValidatedSource[]): MockSourceOption[] {
  return items.map((s, idx) => ({
    id: s.id || `src-${idx}`,
    name: s.quality ? `${s.providerName} (${s.quality})` : s.providerName,
    provider: s.providerName,
    format: s.format === "mp4" ? "MP4" : "HLS",
    note: s.playable
      ? s.directPlaybackSupported
        ? `${s.latencyMs}ms • Direct`
        : `${s.latencyMs}ms • CORS Check`
      : s.validationNote || "Unavailable",
    playable: s.playable,
  }));
}

function mapExternalSubtitles(tracks: SubtitleTrack[]): MockSubtitleOption[] {
  return tracks.map((t, idx) => {
    const label = t.label || t.language;
    return {
      id: `ext-${t.language}-${idx}`,
      language: t.language,
      label,
      format: t.format === "srt" ? "SRT" : "VTT",
      dir: isRtlLanguage(t.language, label) ? "rtl" : "ltr",
      sampleText: label,
      sourceUrl: t.url,
    };
  });
}

export function useHlsPlayback(
  liveQuery?: LiveMediaQuery,
  liveChannel?: LiveChannelQuery
): UseHlsPlaybackResult {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const hlsRef = React.useRef<Hls | null>(null);
  const attemptedSourceIdsRef = React.useRef<Set<string>>(new Set());

  const hasLiveTarget = Boolean(liveQuery || liveChannel);

  const [status, setStatus] = React.useState<LivePlaybackStatus>(
    hasLiveTarget ? "loading" : "idle"
  );
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [autoplayMutedNotice, setAutoplayMutedNotice] = React.useState(false);

  const [rawSources, setRawSources] = React.useState<ValidatedSource[]>([]);
  const [selectedSourceId, setSelectedSourceId] = React.useState<string>("");
  const [retryNonce, setRetryNonce] = React.useState(0);

  const [qualityLevels, setQualityLevels] = React.useState<LiveQualityLevel[]>([
    { index: -1, label: "Auto" },
  ]);
  const [selectedQualityIndex, setSelectedQualityIndex] = React.useState(-1);

  const [audioTracks, setAudioTracks] = React.useState<MockAudioOption[]>([]);
  const [selectedAudioId, setSelectedAudioId] = React.useState<string>("");

  const [hlsSubtitles, setHlsSubtitles] = React.useState<MockSubtitleOption[]>([]);
  const [hlsCueRevision, setHlsCueRevision] = React.useState(0);
  const [externalSubtitles, setExternalSubtitles] = React.useState<MockSubtitleOption[]>([]);
  const [selectedSubtitleId, setSelectedSubtitleId] = React.useState<string>("off");
  const [activeCueText, setActiveCueText] = React.useState<string | null>(null);
  const [activeCues, setActiveCues] = React.useState<SubtitleCue[]>([]);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [bufferedTime, setBufferedTime] = React.useState(0);
  const [seekableRange, setSeekableRange] = React.useState<SeekableRange | null>(null);
  const [isLiveStream, setIsLiveStream] = React.useState(false);
  const seekableRangeRef = React.useRef<SeekableRange | null>(null);

  // 1. Fetch validated sources + independent external subtitles from /api/player/sources
  React.useEffect(() => {
    if (!liveQuery && !liveChannel) {
      setStatus("idle");
      setRawSources([]);
      setExternalSubtitles([]);
      setErrorMessage(null);
      setAutoplayMutedNotice(false);
      return;
    }

    const controller = new AbortController();
    attemptedSourceIdsRef.current.clear();
    setStatus("loading");
    setErrorMessage(null);
    setAutoplayMutedNotice(false);
    setRawSources([]);
    setSelectedSourceId("");
    setHlsSubtitles([]);
    setExternalSubtitles([]);
    setSelectedSubtitleId("off");
    setActiveCues([]);
    setActiveCueText(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedTime(0);
    setIsPlaying(false);

    if (liveChannel) {
      setIsLiveStream(true);
      const liveSource: ValidatedSource = {
        id: `live-${liveChannel.channelId}`,
        providerId: "xtream-live",
        providerName: "Live TV",
        url: liveChannel.streamUrl,
        format: "hls",
        playable: true,
        directPlaybackSupported: true,
        latencyMs: 0,
        score: 100,
        subtitles: [],
        audioTracks: [],
      };
      setRawSources([liveSource]);
      setSelectedSourceId(liveSource.id);
      return;
    }

    if (!liveQuery) return;

    const params = new URLSearchParams({
      type: liveQuery.type,
      tmdbId: liveQuery.tmdbId,
    });
    if (liveQuery.type === "tv") {
      params.set("season", String(liveQuery.season ?? 1));
      params.set("episode", String(liveQuery.episode ?? 1));
    }

    fetch(`/api/player/sources?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as AggregationResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || `API returned ${res.status}`);
        }

        // Preserve external subtitles even when no video source is playable.
        if (Array.isArray(data.subtitles) && data.subtitles.length > 0) {
          setExternalSubtitles(mapExternalSubtitles(data.subtitles));
        }

        const playableList = data.sources.filter((s) => s.playable);
        if (playableList.length === 0) {
          setRawSources(data.sources);
          setStatus("error");
          const detail =
            data.sources[0]?.validationNote ||
            data.providerErrors?.[0]?.error;
          setErrorMessage(
            detail
              ? `No playable streams found for this title (${detail}).`
              : "No playable streams found for this title."
          );
          return;
        }
        setRawSources(data.sources);
        setSelectedSourceId(playableList[0].id);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setStatus("error");
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load sources."
        );
      });

    return () => controller.abort();
  }, [
    liveQuery?.type,
    liveQuery?.tmdbId,
    liveQuery?.season,
    liveQuery?.episode,
    liveChannel?.channelId,
    liveChannel?.streamUrl,
    retryNonce,
  ]);

  const activeSource = React.useMemo(
    () => rawSources.find((s) => s.id === selectedSourceId) ?? null,
    [rawSources, selectedSourceId]
  );

  const fallbackRef = React.useRef<(reason: string) => void>(() => {});
  fallbackRef.current = (reason: string) => {
    const nextPlayable = rawSources.find(
      (s) => s.playable && !attemptedSourceIdsRef.current.has(s.id)
    );
    if (nextPlayable) {
      setSelectedSourceId(nextPlayable.id);
    } else {
      setStatus("error");
      setErrorMessage(reason);
    }
  };

  // 2. Attach active source to <video> via hls.js or native HLS / MP4, and attempt autoplay
  React.useEffect(() => {
    const video = videoRef.current;
    if ((!liveQuery && !liveChannel) || !activeSource || !video) return;

    let cancelled = false;
    attemptedSourceIdsRef.current.add(activeSource.id);
    setStatus("loading");
    setErrorMessage(null);
    setQualityLevels([{ index: -1, label: "Auto" }]);
    setSelectedQualityIndex(-1);
    setAudioTracks([]);
    setHlsSubtitles([]);
    setActiveCues([]);
    setActiveCueText(null);

    const cleanup = () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute("src");
      video.load();
    };

    const fallbackToNextSource = (reason: string) => {
      const nextPlayable = rawSources.find(
        (s) => s.playable && !attemptedSourceIdsRef.current.has(s.id)
      );
      if (nextPlayable) {
        setSelectedSourceId(nextPlayable.id);
      } else {
        setStatus("error");
        setErrorMessage(reason);
      }
    };

    const runAutoplay = async () => {
      if (cancelled) return;
      const outcome = await attemptAutoplay(video);
      if (cancelled) return;
      if (outcome.started && outcome.mutedFallback) {
        setAutoplayMutedNotice(true);
      }
    };

    const attach = async () => {
      if (activeSource.format === "mp4") {
        video.src = activeSource.url;
        setStatus("ready");
        await runAutoplay();
        return;
      }

      const HlsMod = (await import("hls.js")).default;
      if (cancelled) return;

      if (HlsMod.isSupported()) {
        const hls = new HlsMod({
          enableWorker: true,
          lowLatencyMode: Boolean(liveChannel),
          capLevelToPlayerSize: true,
          abrEwmaDefaultEstimate: 1_500_000,
          manifestLoadingTimeOut: 15_000,
          fragLoadingTimeOut: 30_000,
          fragLoadingMaxRetry: 4,
        });
        hlsRef.current = hls;

        hls.on(HlsMod.Events.LEVEL_LOADED, (_evt, data) => {
          if (cancelled) return;
          setIsLiveStream(Boolean(data.details?.live));
          if (
            !data.details?.live &&
            Number.isFinite(data.details?.totalduration) &&
            data.details.totalduration > 0
          ) {
            setDuration((prev) =>
              prev > 0 ? prev : data.details.totalduration
            );
          }
        });

        hls.on(HlsMod.Events.MANIFEST_PARSED, (_evt, data) => {
          if (cancelled) return;
          const levels: LiveQualityLevel[] = [
            { index: -1, label: "Auto" },
            ...data.levels
              .map((lvl, index) => ({
                index,
                label: lvl.height ? `${lvl.height}p` : `Level ${index + 1}`,
                height: lvl.height || undefined,
              }))
              .sort((a, b) => (b.height ?? 0) - (a.height ?? 0)),
          ];
          setQualityLevels(levels);
          setStatus("ready");
          void runAutoplay();
        });

        hls.on(HlsMod.Events.AUDIO_TRACKS_UPDATED, (_evt, data) => {
          if (cancelled) return;
          const mapped: MockAudioOption[] = data.audioTracks.map((t, idx) => ({
            id: String(idx),
            language: t.lang || "und",
            label: t.name || t.lang || `Audio ${idx + 1}`,
            channels: "HLS",
          }));
          setAudioTracks(mapped);
          if (hls.audioTrack >= 0) {
            setSelectedAudioId(String(hls.audioTrack));
          } else if (mapped.length > 0) {
            setSelectedAudioId(mapped[0].id);
          }
        });

        hls.on(HlsMod.Events.SUBTITLE_TRACKS_UPDATED, (_evt, data) => {
          if (cancelled) return;
          const mapped: MockSubtitleOption[] = data.subtitleTracks.map((t, idx) => {
            const label = t.name || t.lang || `Subtitle ${idx + 1}`;
            return {
              id: String(idx),
              language: t.lang || "und",
              label,
              format: "VTT",
              dir: isRtlLanguage(t.lang, label) ? "rtl" : "ltr",
              sampleText: label,
            };
          });
          setHlsSubtitles(mapped);
          hls.subtitleDisplay = false;
          setHlsCueRevision((r) => r + 1);
        });

        hls.on(HlsMod.Events.CUES_PARSED, () => {
          if (!cancelled) setHlsCueRevision((r) => r + 1);
        });

        hls.on(HlsMod.Events.SUBTITLE_FRAG_PROCESSED, () => {
          if (!cancelled) setHlsCueRevision((r) => r + 1);
        });

        let mediaRecoveryAttempts = 0;
        hls.on(HlsMod.Events.ERROR, (_evt, data) => {
          if (cancelled || !data.fatal) return;
          if (data.type === HlsMod.ErrorTypes.NETWORK_ERROR) {
            fallbackToNextSource(
              `Stream network error (${data.details || "failed to load"})`
            );
          } else if (
            data.type === HlsMod.ErrorTypes.MEDIA_ERROR &&
            mediaRecoveryAttempts < 2
          ) {
            mediaRecoveryAttempts++;
            hls.recoverMediaError();
          } else {
            fallbackToNextSource(
              `Playback error (${data.details || "unsupported media"})`
            );
          }
        });

        hls.loadSource(activeSource.url);
        hls.attachMedia(video);
        return;
      }

      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = activeSource.url;
        setStatus("ready");
        await runAutoplay();
        return;
      }

      setStatus("error");
      setErrorMessage("HLS playback is not supported in this browser.");
    };

    attach().catch((err) => {
      if (cancelled) return;
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to initialize HLS player."
      );
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [liveQuery, liveChannel, activeSource, rawSources]);

  // 3. Sync HTML5 <video> events
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || (!liveQuery && !liveChannel)) return;

    const updateSeekable = () => {
      if (video.seekable.length > 0) {
        const range: SeekableRange = {
          start: video.seekable.start(0),
          end: video.seekable.end(video.seekable.length - 1),
        };
        seekableRangeRef.current = range;
        setSeekableRange(range);
      } else {
        seekableRangeRef.current = null;
        setSeekableRange(null);
      }
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setStatus((s) => (s === "error" ? s : "buffering"));
    const onCanPlay = () => {
      setStatus((s) => (s === "error" ? s : "ready"));
      updateSeekable();
    };
    const onPlaying = () => setStatus("ready");
    const onDurationChange = () => {
      if (Number.isFinite(video.duration)) setDuration(video.duration);
      updateSeekable();
    };
    const onTimeUpdate = () => {
      setCurrentTime(video.currentTime || 0);
      if (video.buffered.length > 0) {
        setBufferedTime(video.buffered.end(video.buffered.length - 1));
      }
      updateSeekable();
    };
    const onSeeked = () => {
      setCurrentTime(video.currentTime || 0);
      updateSeekable();
    };
    const onError = () => {
      fallbackRef.current("The browser could not play this media source.");
    };

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("canplay", onCanPlay);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("durationchange", onDurationChange);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("durationchange", onDurationChange);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
  }, [liveQuery]);

  const combinedSubtitles = React.useMemo(
    () => [...hlsSubtitles, ...externalSubtitles],
    [hlsSubtitles, externalSubtitles]
  );

  // 4. Load external VTT cues OR bind HLS <video>.textTracks cues
  React.useEffect(() => {
    const video = videoRef.current;
    if (!liveQuery) return;

    if (selectedSubtitleId === "off") {
      setActiveCues([]);
      setActiveCueText(null);
      if (video) {
        for (let i = 0; i < video.textTracks.length; i++) {
          video.textTracks[i].mode = "disabled";
          video.textTracks[i].oncuechange = null;
        }
      }
      return;
    }

    const selectedObj = combinedSubtitles.find((s) => s.id === selectedSubtitleId);
    if (selectedObj?.sourceUrl) {
      const controller = new AbortController();
      fetch(selectedObj.sourceUrl, { signal: controller.signal })
        .then((r) => (r.ok ? r.text() : ""))
        .then((text) => {
          if (controller.signal.aborted) return;
          setActiveCues(parseVttCues(text));
        })
        .catch(() => {
          if (!controller.signal.aborted) setActiveCues([]);
        });
      return () => controller.abort();
    }

    if (!video) return;

    const readTrackCues = (track: TextTrack) => {
      const list: SubtitleCue[] = [];
      if (track.cues) {
        for (let i = 0; i < track.cues.length; i++) {
          const cue = track.cues[i] as VTTCue;
          if (cue.text) {
            list.push({
              start: cue.startTime,
              end: cue.endTime,
              text: cue.text.replace(/<[^>]+>/g, ""),
            });
          }
        }
      }
      setActiveCues(list.sort((a, b) => a.start - b.start));
    };

    const findSelectedTextTrack = (tracks: TextTrackList): TextTrack | undefined => {
      const idx = Number(selectedSubtitleId);
      if (Number.isInteger(idx) && tracks[idx]) {
        return tracks[idx];
      }
      if (selectedObj) {
        for (let i = 0; i < tracks.length; i++) {
          const t = tracks[i];
          if (
            (t.label && t.label === selectedObj.label) ||
            (t.language && t.language === selectedObj.language)
          ) {
            return t;
          }
        }
      }
      return undefined;
    };

    const syncCues = () => {
      const track = findSelectedTextTrack(video.textTracks);
      if (!track) {
        setActiveCues([]);
        return;
      }
      readTrackCues(track);
    };

    const bindTracks = () => {
      const tracks = video.textTracks;
      const target = findSelectedTextTrack(tracks);
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i];
        const isTarget = t === target;
        t.mode = isTarget ? "hidden" : "disabled";
        t.oncuechange = isTarget ? syncCues : null;
      }
      syncCues();
    };

    bindTracks();
    const tracks = video.textTracks;
    tracks.addEventListener("addtrack", bindTracks);

    return () => {
      tracks.removeEventListener("addtrack", bindTracks);
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].oncuechange = null;
      }
    };
  }, [liveQuery, selectedSubtitleId, combinedSubtitles, hlsCueRevision]);

  // Strict time-based YouTube-like subtitle cue lookup for both HLS and external VTT tracks
  React.useEffect(() => {
    if (selectedSubtitleId === "off") {
      setActiveCueText(null);
      return;
    }
    setActiveCueText(findCueAtTime(activeCues, currentTime));
  }, [selectedSubtitleId, activeCues, currentTime]);

  const getCueAtTime = React.useCallback(
    (timeSeconds: number): string | null => findCueAtTime(activeCues, timeSeconds),
    [activeCues]
  );

  const selectQuality = React.useCallback((index: number) => {
    setSelectedQualityIndex(index);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = index;
    }
  }, []);

  const selectAudio = React.useCallback((id: string) => {
    setSelectedAudioId(id);
    const idx = Number(id);
    if (hlsRef.current && Number.isInteger(idx)) {
      hlsRef.current.audioTrack = idx;
    }
  }, []);

  const selectSubtitle = React.useCallback((id: string) => {
    setSelectedSubtitleId(id);
    if (hlsRef.current) {
      const numeric = Number(id);
      hlsRef.current.subtitleTrack =
        id === "off" || !Number.isInteger(numeric) ? -1 : numeric;
    }
  }, []);

  const selectSource = React.useCallback((id: string) => {
    attemptedSourceIdsRef.current.delete(id);
    setSelectedSourceId(id);
  }, []);

  const mappedSources = React.useMemo(
    () => mapValidatedSources(rawSources),
    [rawSources]
  );

  return {
    videoRef,
    status,
    errorMessage,
    activeSourceFormat: activeSource?.format,
    activeSourceSupportsCors: Boolean(activeSource?.directPlaybackSupported),
    autoplayMutedNotice,
    clearAutoplayMutedNotice: () => setAutoplayMutedNotice(false),
    sources: mappedSources,
    selectedSourceId,
    selectSource,
    qualityLevels,
    selectedQualityIndex,
    selectQuality,
    audioTracks,
    selectedAudioId,
    selectAudio,
    subtitles: combinedSubtitles,
    selectedSubtitleId,
    selectSubtitle,
    activeCueText,
    getCueAtTime,
    isPlaying,
    currentTime,
    duration,
    bufferedTime,
    seekableRange,
    isLiveStream,
    play: () => {
      videoRef.current?.play().catch(() => {});
    },
    pause: () => {
      videoRef.current?.pause();
    },
    seek: (sec: number) => {
      const video = videoRef.current;
      if (!video) return;
      const effectiveDuration =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : duration;
      const clamped = clampSeekTime(
        sec,
        effectiveDuration,
        seekableRangeRef.current
      );
      if (clamped === null) return;
      video.currentTime = clamped;
      setCurrentTime(clamped);
    },
    setVolume: (vol: number) => {
      if (videoRef.current)
        videoRef.current.volume = Math.max(0, Math.min(1, vol / 100));
    },
    setMuted: (muted: boolean) => {
      if (videoRef.current) videoRef.current.muted = muted;
    },
    setPlaybackRate: (rate: number) => {
      if (videoRef.current) videoRef.current.playbackRate = rate;
    },
    retry: () => {
      attemptedSourceIdsRef.current.clear();
      setRetryNonce((n) => n + 1);
    },
  };
}
