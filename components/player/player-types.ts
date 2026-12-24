export type PlayerMenuKind =
  | "none"
  | "episodes"
  | "sources"
  | "subtitles"
  | "settings";

export interface MockEpisode {
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  durationSeconds: number;
  thumbnailUrl: string;
}

export interface MockSeason {
  seasonNumber: number;
  label: string;
  episodes: MockEpisode[];
}

export interface PlayerMediaMetadata {
  mediaType: "movie" | "series" | "live";
  title: string;
  logoText?: string;
  logoUrl?: string;
  overview?: string;
  releaseYear?: string;
  rating?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  durationSeconds: number;
  backdropUrl?: string;
  seasons?: MockSeason[];
}

export interface LiveMediaQuery {
  type: "movie" | "tv";
  tmdbId: string;
  season?: number;
  episode?: number;
}

export interface LiveChannelQuery {
  channelId: string;
  streamUrl: string;
}

export interface LiveQualityLevel {
  index: number; // -1 = Auto
  label: string;
  height?: number;
}

export interface MockSourceOption {
  id: string;
  name: string;
  provider: string;
  format: "HLS" | "MP4";
  note: string;
  playable?: boolean;
}

export interface MockSubtitleOption {
  id: string;
  language: string;
  label: string;
  format: "VTT" | "SRT";
  dir?: "ltr" | "rtl";
  sampleText: string;
  sourceUrl?: string;
  isUploaded?: boolean;
}

export interface MockAudioOption {
  id: string;
  language: string;
  label: string;
  channels: string;
}

export type SubtitleFontFamily = "sans" | "serif" | "mono" | "rounded";
export type SubtitleFontSize = "sm" | "md" | "lg" | "xl";
export type SubtitleTextColor = "white" | "gray" | "ivory";
export type SubtitleBgColor = "black" | "charcoal" | "none";
export type SubtitleOutlineStyle = "none" | "thin" | "bold";
export type SubtitleShadowStyle = "none" | "soft" | "strong";
export type SubtitlePosition = "bottom" | "lower-third" | "top";

export interface SubtitleAppearanceSettings {
  fontFamily: SubtitleFontFamily;
  fontSize: SubtitleFontSize;
  fontSizePx?: number;
  textColor: SubtitleTextColor;
  textColorHex?: string;
  bgColor: SubtitleBgColor;
  bgColorHex?: string;
  bgOpacity: number; // 0 - 100
  outline: SubtitleOutlineStyle;
  outlineColorHex?: string;
  shadow: SubtitleShadowStyle;
  position: SubtitlePosition;
  positionPercent?: number; // 5 - 85 (% from bottom)
  delayMs: number; // -5000 to +5000
}

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleAppearanceSettings = {
  fontFamily: "sans",
  fontSize: "md",
  fontSizePx: 18,
  textColor: "white",
  textColorHex: "#FFFFFF",
  bgColor: "black",
  bgColorHex: "#000000",
  bgOpacity: 75,
  outline: "none",
  outlineColorHex: "#000000",
  shadow: "soft",
  position: "bottom",
  positionPercent: 10,
  delayMs: 0,
};

export const MOCK_SOURCES: MockSourceOption[] = [
  {
    id: "vixsrc-auto",
    name: "VixSrc Primary",
    provider: "VixSrc",
    format: "HLS",
    note: "Adaptive • Mock",
  },
  {
    id: "vixsrc-720",
    name: "VixSrc 720p",
    provider: "VixSrc",
    format: "HLS",
    note: "Direct • Mock",
  },
  {
    id: "fallback-1",
    name: "Edge Mirror",
    provider: "Mirror",
    format: "MP4",
    note: "Backup • Mock",
  },
];

export const MOCK_SUBTITLES: MockSubtitleOption[] = [
  {
    id: "en",
    language: "en",
    label: "English",
    format: "VTT",
    dir: "ltr",
    sampleText: "The first rule of Fight Club is you do not talk about it.",
  },
  {
    id: "ar",
    language: "ar",
    label: "العربية (Arabic)",
    format: "VTT",
    dir: "rtl",
    sampleText: "القاعدة الأولى هي ألا تتحدث عن هذا أبداً.",
  },
  {
    id: "fr",
    language: "fr",
    label: "Français (French)",
    format: "VTT",
    dir: "ltr",
    sampleText: "La première règle est de ne jamais en parler.",
  },
  {
    id: "es",
    language: "es",
    label: "Español (Spanish)",
    format: "VTT",
    dir: "ltr",
    sampleText: "La primera regla es no hablar de ello.",
  },
  {
    id: "de",
    language: "de",
    label: "Deutsch (German)",
    format: "VTT",
    dir: "ltr",
    sampleText: "Die erste Regel lautet: Man spricht nicht darüber.",
  },
  {
    id: "it",
    language: "it",
    label: "Italiano (Italian)",
    format: "VTT",
    dir: "ltr",
    sampleText: "La prima regola è non parlarne mai.",
  },
  {
    id: "pt",
    language: "pt",
    label: "Português (Portuguese)",
    format: "VTT",
    dir: "ltr",
    sampleText: "A primeira regra é não falar sobre isso.",
  },
  {
    id: "tr",
    language: "tr",
    label: "Türkçe (Turkish)",
    format: "VTT",
    dir: "ltr",
    sampleText: "İlk kural, bundan asla bahsetmemektir.",
  },
  {
    id: "ru",
    language: "ru",
    label: "Русский (Russian)",
    format: "VTT",
    dir: "ltr",
    sampleText: "Первое правило — никому не рассказывать об этом.",
  },
  {
    id: "ja",
    language: "ja",
    label: "日本語 (Japanese)",
    format: "VTT",
    dir: "ltr",
    sampleText: "最初のルールは、誰にも話さないことだ。",
  },
  {
    id: "ko",
    language: "ko",
    label: "한국어 (Korean)",
    format: "VTT",
    dir: "ltr",
    sampleText: "첫 번째 규칙은 절대 말하지 않는 것입니다.",
  },
  {
    id: "zh",
    language: "zh",
    label: "中文 (Chinese)",
    format: "VTT",
    dir: "ltr",
    sampleText: "第一条规则是绝对不要谈论这件事。",
  },
  {
    id: "hi",
    language: "hi",
    label: "हिन्दी (Hindi)",
    format: "VTT",
    dir: "ltr",
    sampleText: "पहला नियम यह है कि आप इसके बारे में बात नहीं करेंगे।",
  },
  {
    id: "nl",
    language: "nl",
    label: "Nederlands (Dutch)",
    format: "VTT",
    dir: "ltr",
    sampleText: "De eerste regel is dat je er nooit over praat.",
  },
];

export const MOCK_AUDIO_TRACKS: MockAudioOption[] = [
  { id: "eng", language: "en", label: "English (Original)", channels: "AAC 2.0" },
  { id: "ita", language: "it", label: "Italian", channels: "AAC 2.0" },
];

export const MOCK_MOVIE_DATA: PlayerMediaMetadata = {
  mediaType: "movie",
  title: "Fight Club",
  logoText: "FIGHT CLUB",
  durationSeconds: 8340,
  backdropUrl:
    "https://image.tmdb.org/t/p/original/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
};

export const MOCK_SERIES_DATA: PlayerMediaMetadata = {
  mediaType: "series",
  title: "Game of Thrones",
  logoText: "GAME OF THRONES",
  seasonNumber: 1,
  episodeNumber: 1,
  episodeTitle: "Winter Is Coming",
  durationSeconds: 3720,
  backdropUrl:
    "https://image.tmdb.org/t/p/original/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg",
  seasons: [
    {
      seasonNumber: 1,
      label: "Season 1",
      episodes: [
        {
          seasonNumber: 1,
          episodeNumber: 1,
          title: "Winter Is Coming",
          durationSeconds: 3720,
          thumbnailUrl:
            "https://image.tmdb.org/t/p/w500/9hGF3WUkBf7cSjMg0cdMDHJkByd.jpg",
        },
        {
          seasonNumber: 1,
          episodeNumber: 2,
          title: "The Kingsroad",
          durationSeconds: 3360,
          thumbnailUrl:
            "https://image.tmdb.org/t/p/w500/wrGWeW4WKxnaeA8sxJb2T9O6ryo.jpg",
        },
        {
          seasonNumber: 1,
          episodeNumber: 3,
          title: "Lord Snow",
          durationSeconds: 3480,
          thumbnailUrl:
            "https://image.tmdb.org/t/p/w500/lT2vE3k5M3N5aP6uG4Y3Y2U3pP2.jpg",
        },
      ],
    },
    {
      seasonNumber: 2,
      label: "Season 2",
      episodes: [
        {
          seasonNumber: 2,
          episodeNumber: 1,
          title: "The North Remembers",
          durationSeconds: 3180,
          thumbnailUrl:
            "https://image.tmdb.org/t/p/w500/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg",
        },
        {
          seasonNumber: 2,
          episodeNumber: 2,
          title: "The Night Lands",
          durationSeconds: 3240,
          thumbnailUrl:
            "https://image.tmdb.org/t/p/w500/9hGF3WUkBf7cSjMg0cdMDHJkByd.jpg",
        },
      ],
    },
  ],
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

export function getSubtitleTextClass(settings: SubtitleAppearanceSettings): string {
  const family =
    settings.fontFamily === "serif"
      ? "font-serif"
      : settings.fontFamily === "mono"
        ? "font-mono"
        : settings.fontFamily === "rounded"
          ? "font-sans tracking-wide"
          : "font-sans";

  const size =
    typeof settings.fontSizePx === "number"
      ? ""
      : settings.fontSize === "sm"
        ? "text-xs sm:text-sm"
        : settings.fontSize === "lg"
          ? "text-base sm:text-xl"
          : settings.fontSize === "xl"
            ? "text-lg sm:text-2xl"
            : "text-sm sm:text-base";

  const color = settings.textColorHex
    ? ""
    : settings.textColor === "gray"
      ? "text-zinc-300"
      : settings.textColor === "ivory"
        ? "text-stone-100"
        : "text-white";

  return `${family} ${size} ${color}`.trim();
}

export function getSubtitleInlineStyle(
  settings: SubtitleAppearanceSettings
): React.CSSProperties {
  const alpha = Math.max(0, Math.min(1, settings.bgOpacity / 100));
  const bgRgb = settings.bgColorHex ? hexToRgb(settings.bgColorHex) : null;
  const backgroundColor =
    settings.bgColor === "none"
      ? "transparent"
      : bgRgb
        ? `rgba(${bgRgb.r}, ${bgRgb.g}, ${bgRgb.b}, ${alpha})`
        : settings.bgColor === "charcoal"
          ? `rgba(24, 24, 27, ${alpha})`
          : `rgba(0, 0, 0, ${alpha})`;

  const outlineColor = settings.outlineColorHex || "#000000";
  const shadows: string[] = [];
  if (settings.outline === "thin") {
    shadows.push(
      `-1px -1px 0 ${outlineColor}`,
      `1px -1px 0 ${outlineColor}`,
      `-1px 1px 0 ${outlineColor}`,
      `1px 1px 0 ${outlineColor}`
    );
  } else if (settings.outline === "bold") {
    shadows.push(
      `-2px -2px 0 ${outlineColor}`,
      `2px -2px 0 ${outlineColor}`,
      `-2px 2px 0 ${outlineColor}`,
      `2px 2px 0 ${outlineColor}`,
      `0 -2px 0 ${outlineColor}`,
      `0 2px 0 ${outlineColor}`,
      `-2px 0 0 ${outlineColor}`,
      `2px 0 0 ${outlineColor}`
    );
  }

  if (settings.shadow === "soft") {
    shadows.push("0 2px 6px rgba(0,0,0,0.85)");
  } else if (settings.shadow === "strong") {
    shadows.push("0 3px 10px rgba(0,0,0,0.98)", "0 1px 3px rgba(0,0,0,0.95)");
  }

  return {
    backgroundColor,
    color: settings.textColorHex || undefined,
    fontSize:
      typeof settings.fontSizePx === "number"
        ? `${settings.fontSizePx}px`
        : undefined,
    textShadow: shadows.length > 0 ? shadows.join(", ") : "none",
  };
}
