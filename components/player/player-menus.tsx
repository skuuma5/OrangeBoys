"use client";

import * as React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Upload,
} from "lucide-react";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  describeDelayOffset,
  formatDelaySeconds,
} from "@/lib/player/utils/timeline-helpers";
import {
  DEFAULT_SUBTITLE_SETTINGS,
  getSubtitleInlineStyle,
  getSubtitleTextClass,
  type LiveQualityLevel,
  type MockAudioOption,
  type MockSourceOption,
  type MockSubtitleOption,
  type PlayerMenuKind,
  type SubtitleAppearanceSettings,
  type SubtitleFontFamily,
  type SubtitleOutlineStyle,
  type SubtitleShadowStyle,
} from "./player-types";

type SettingsTab = "main" | "speed" | "quality" | "seek" | "audio" | "subtitles";

interface PlayerMenusProps {
  activeMenu: PlayerMenuKind;
  onClose: () => void;
  sources: MockSourceOption[];
  selectedSourceId: string;
  onSelectSource: (id: string) => void;
  subtitles: MockSubtitleOption[];
  selectedSubtitleId: string;
  onSelectSubtitle: (id: string) => void;
  onUploadMockSubtitle: (fileName: string) => void;
  audioTracks: MockAudioOption[];
  selectedAudioId: string;
  onSelectAudio: (id: string) => void;
  playbackSpeed: number;
  onSelectSpeed: (speed: number) => void;
  quality: string;
  onSelectQuality: (q: string) => void;
  qualityLevels?: LiveQualityLevel[];
  selectedQualityIndex?: number;
  onSelectQualityIndex?: (index: number) => void;
  isLiveMode?: boolean;
  isLiveChannel?: boolean;
  seekSeconds: number;
  onSelectSeekSeconds: (sec: number) => void;
  subtitleSettings: SubtitleAppearanceSettings;
  onUpdateSubtitleSettings: (next: SubtitleAppearanceSettings) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const QUALITY_OPTIONS = ["Auto", "1080p", "720p", "480p"];
const SEEK_OPTIONS = [5, 10, 15, 30];

const TEXT_COLOR_SWATCHES = [
  { label: "White", hex: "#FFFFFF" },
  { label: "Soft Gray", hex: "#D4D4D8" },
  { label: "Warm Ivory", hex: "#FEF3C7" },
  { label: "Amber", hex: "#FDBA74" },
  { label: "Sky", hex: "#93C5FD" },
  { label: "Mint", hex: "#86EFAC" },
];

const BG_COLOR_SWATCHES = [
  { label: "Black", hex: "#000000" },
  { label: "Charcoal", hex: "#18181B" },
  { label: "Slate", hex: "#0F172A" },
];

const OUTLINE_COLOR_SWATCHES = [
  { label: "Black", hex: "#000000" },
  { label: "Dark Gray", hex: "#27272A" },
  { label: "White", hex: "#FFFFFF" },
];

const DEFAULT_PREVIEW_SUBTITLE: MockSubtitleOption = {
  id: "preview-default",
  language: "en",
  label: "Default Preview",
  format: "VTT",
  dir: "ltr",
  sampleText: "Live subtitle preview • Sample text",
};

export function PlayerMenus({
  activeMenu,
  onClose,
  sources,
  selectedSourceId,
  onSelectSource,
  subtitles,
  selectedSubtitleId,
  onSelectSubtitle,
  onUploadMockSubtitle,
  audioTracks,
  selectedAudioId,
  onSelectAudio,
  playbackSpeed,
  onSelectSpeed,
  quality,
  onSelectQuality,
  qualityLevels,
  selectedQualityIndex = -1,
  onSelectQualityIndex,
  isLiveMode = false,
  isLiveChannel = false,
  seekSeconds,
  onSelectSeekSeconds,
  subtitleSettings,
  onUpdateSubtitleSettings,
}: PlayerMenusProps) {
  const [settingsTab, setSettingsTab] = React.useState<SettingsTab>("main");
  const [delayInputText, setDelayInputText] = React.useState(
    (subtitleSettings.delayMs / 1000).toFixed(2)
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setDelayInputText((subtitleSettings.delayMs / 1000).toFixed(2));
  }, [subtitleSettings.delayMs]);

  React.useEffect(() => {
    if (activeMenu === "settings") {
      setSettingsTab("main");
    }
  }, [activeMenu]);

  if (activeMenu === "none" || activeMenu === "episodes") return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadMockSubtitle(file.name);
      e.target.value = "";
    }
  };

  const activeAudio = audioTracks.find((a) => a.id === selectedAudioId);
  const activeSubObj =
    selectedSubtitleId === "off"
      ? undefined
      : subtitles.find((s) => s.id === selectedSubtitleId);
  const previewSub = activeSubObj ?? subtitles[0] ?? DEFAULT_PREVIEW_SUBTITLE;

  const isWideSettings = activeMenu === "settings" && settingsTab === "subtitles";

  return (
    <div
      className={`absolute bottom-16 right-3 z-30 w-[calc(100%-1.5rem)] overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-xl sm:right-5 ${
        isWideSettings ? "max-w-[380px]" : "max-w-[320px]"
      }`}
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label={`${activeMenu} menu`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt"
        className="hidden"
        onChange={handleFileChange}
      />

      {activeMenu === "sources" && (
        <div className="p-2">
          <div className="flex items-center justify-between border-b border-white/10 px-2.5 py-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
              {isLiveMode ? "Sources" : "Sources (Mock)"}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-white/50 hover:text-white"
            >
              Esc
            </button>
          </div>
          <div className="mt-1 space-y-0.5">
            {sources.map((src) => {
              const selected = src.id === selectedSourceId;
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => {
                    onSelectSource(src.id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                    selected
                      ? "bg-white/15 text-white"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <div>
                    <div className="font-medium">{src.name}</div>
                    <div className="text-[11px] text-white/50">
                      {src.format} • {src.note}
                    </div>
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0 text-white" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeMenu === "subtitles" && (
        <div className="max-h-[360px] overflow-y-auto p-2 hide-scrollbar">
          <div className="flex items-center justify-between border-b border-white/10 px-2.5 py-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
              Subtitles & Audio
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/85 hover:bg-white/15"
            >
              <Upload className="h-3 w-3" />
              <span>Upload .srt/.vtt</span>
            </button>
          </div>

          <div className="mt-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/45">
            Subtitles
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectSubtitle("off")}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                selectedSubtitleId === "off"
                  ? "bg-white/15 text-white"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>Off</span>
              {selectedSubtitleId === "off" && <Check className="h-4 w-4 text-white" />}
            </button>
            {subtitles.map((sub) => {
              const selected = sub.id === selectedSubtitleId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectSubtitle(sub.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                    selected
                      ? "bg-white/15 text-white"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="truncate" dir={sub.dir ?? "ltr"}>
                    {sub.label}{" "}
                    <span className="text-[11px] text-white/45">({sub.format})</span>
                  </span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-white" />}
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-white/10 px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-white/45">
            Audio Track
          </div>
          <div className="space-y-0.5">
            {audioTracks.map((track) => {
              const selected = track.id === selectedAudioId;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectAudio(track.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                    selected
                      ? "bg-white/15 text-white"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="truncate">
                    {track.label}{" "}
                    <span className="text-[11px] text-white/45">• {track.channels}</span>
                  </span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-white" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeMenu === "settings" && (
        <div className="max-h-[410px] overflow-y-auto p-2 hide-scrollbar">
          {settingsTab !== "main" && (
            <button
              type="button"
              onClick={() => setSettingsTab("main")}
              className="mb-1 flex w-full items-center gap-1.5 border-b border-white/10 px-2 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>
                {settingsTab === "subtitles" ? "Subtitle Customization" : settingsTab}
              </span>
            </button>
          )}

          {settingsTab === "main" && (
            <div className="space-y-0.5">
              <div className="border-b border-white/10 px-2.5 py-2 text-xs font-semibold uppercase tracking-wider text-white/70">
                {isLiveMode ? "Player Settings" : "Player Settings (Mock)"}
              </div>
              <SettingsRow
                label="Playback Speed"
                value={`${playbackSpeed}x`}
                onClick={() => setSettingsTab("speed")}
              />
              <SettingsRow
                label="Quality"
                value={
                  isLiveMode && qualityLevels
                    ? qualityLevels.find((l) => l.index === selectedQualityIndex)?.label ??
                      "Auto"
                    : quality
                }
                onClick={() => setSettingsTab("quality")}
              />
              <SettingsRow
                label="Seek Duration"
                value={`${seekSeconds}s`}
                onClick={() => setSettingsTab("seek")}
              />
              <SettingsRow
                label="Audio Track"
                value={activeAudio?.label ?? "Default"}
                onClick={() => setSettingsTab("audio")}
              />
              {!isLiveChannel && (
                <SettingsRow
                  label="Subtitle Style"
                  value={activeSubObj?.label ?? "Off"}
                  onClick={() => setSettingsTab("subtitles")}
                />
              )}
            </div>
          )}

          {settingsTab === "speed" && (
            <div className="space-y-0.5">
              {SPEED_OPTIONS.map((spd) => (
                <OptionButton
                  key={spd}
                  label={spd === 1 ? "Normal (1x)" : `${spd}x`}
                  selected={playbackSpeed === spd}
                  onClick={() => {
                    onSelectSpeed(spd);
                    setSettingsTab("main");
                  }}
                />
              ))}
            </div>
          )}

          {settingsTab === "quality" && (
            <div className="space-y-0.5">
              {isLiveMode && qualityLevels && onSelectQualityIndex
                ? qualityLevels.map((lvl) => (
                    <OptionButton
                      key={lvl.index}
                      label={lvl.label}
                      selected={selectedQualityIndex === lvl.index}
                      onClick={() => {
                        onSelectQualityIndex(lvl.index);
                        setSettingsTab("main");
                      }}
                    />
                  ))
                : QUALITY_OPTIONS.map((q) => (
                    <OptionButton
                      key={q}
                      label={`${q} (Mock)`}
                      selected={quality === q}
                      onClick={() => {
                        onSelectQuality(q);
                        setSettingsTab("main");
                      }}
                    />
                  ))}
            </div>
          )}

          {settingsTab === "seek" && (
            <div className="space-y-0.5">
              {SEEK_OPTIONS.map((sec) => (
                <OptionButton
                  key={sec}
                  label={`${sec} seconds`}
                  selected={seekSeconds === sec}
                  onClick={() => {
                    onSelectSeekSeconds(sec);
                    setSettingsTab("main");
                  }}
                />
              ))}
            </div>
          )}

          {settingsTab === "audio" && (
            <div className="space-y-0.5">
              {audioTracks.map((track) => (
                <OptionButton
                  key={track.id}
                  label={`${track.label} (${track.channels})`}
                  selected={selectedAudioId === track.id}
                  onClick={() => {
                    onSelectAudio(track.id);
                    setSettingsTab("main");
                  }}
                />
              ))}
            </div>
          )}

          {settingsTab === "subtitles" && (
            <div className="space-y-4 p-2 text-xs">
              {/* LIVE Subtitle Preview Box */}
              <div className="rounded-xl bg-zinc-900/90 p-3">
                <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-white/50">
                  <span>Live Preview</span>
                  <span className="tabular-nums text-white/75">
                    {subtitleSettings.positionPercent ?? 10}% •{" "}
                    {formatDelaySeconds(subtitleSettings.delayMs)}
                  </span>
                </div>
                <div className="relative h-24 w-full overflow-hidden rounded-lg bg-gradient-to-b from-zinc-800/70 via-zinc-900/80 to-black">
                  <div
                    style={{
                      bottom: `${Math.min(72, Math.max(6, Math.round((subtitleSettings.positionPercent ?? 10) * 0.75)))}%`,
                    }}
                    className="absolute inset-x-2 flex justify-center text-center transition-[bottom] duration-150"
                  >
                    <span
                      dir={previewSub.dir ?? "ltr"}
                      style={{
                        ...getSubtitleInlineStyle(subtitleSettings),
                        unicodeBidi: "plaintext",
                      }}
                      className={`max-w-full whitespace-pre-line rounded px-2.5 py-0.5 leading-snug ${getSubtitleTextClass(
                        subtitleSettings
                      )}`}
                    >
                      {previewSub.sampleText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Language selector */}
              <FieldRow label="Language">
                <CustomSelect
                  ariaLabel="Subtitle language"
                  variant="compact"
                  value={selectedSubtitleId}
                  onChange={onSelectSubtitle}
                  className="max-w-[180px]"
                  menuClassName="right-0 left-auto"
                  options={[
                    { value: "off", label: "Off" },
                    ...subtitles.map((sub) => ({
                      value: sub.id,
                      label: sub.label,
                      dir: sub.dir,
                    })),
                  ]}
                />
              </FieldRow>

              {/* Section: Text */}
              <SettingsSection title="Text">
                <div className="space-y-2.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: "sans", label: "Sans" },
                        { id: "serif", label: "Serif" },
                        { id: "mono", label: "Mono" },
                        { id: "rounded", label: "Round" },
                      ] as const
                    ).map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() =>
                          onUpdateSubtitleSettings({
                            ...subtitleSettings,
                            fontFamily: font.id as SubtitleFontFamily,
                          })
                        }
                        className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
                          subtitleSettings.fontFamily === font.id
                            ? "bg-white text-black"
                            : "bg-white/8 text-white/75 hover:bg-white/15 hover:text-white"
                        }`}
                      >
                        {font.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-white/65">
                      <span>Font Size</span>
                      <span className="font-semibold tabular-nums text-white">
                        {subtitleSettings.fontSizePx ?? 18}px
                      </span>
                    </div>
                    <input
                      aria-label="Subtitle font size"
                      type="range"
                      min={12}
                      max={32}
                      step={1}
                      value={subtitleSettings.fontSizePx ?? 18}
                      onChange={(e) =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          fontSizePx: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#F77700]"
                    />
                  </div>
                </div>
              </SettingsSection>

              {/* Section: Colors */}
              <SettingsSection title="Colors">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TEXT_COLOR_SWATCHES.map((swatch) => {
                      const active =
                        (subtitleSettings.textColorHex || "#FFFFFF").toUpperCase() ===
                        swatch.hex;
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          aria-label={`Text color ${swatch.label}`}
                          title={swatch.label}
                          onClick={() =>
                            onUpdateSubtitleSettings({
                              ...subtitleSettings,
                              textColorHex: swatch.hex,
                            })
                          }
                          style={{ backgroundColor: swatch.hex }}
                          className={`h-6 w-6 rounded-full transition ${
                            active
                              ? "ring-2 ring-[#F77700] ring-offset-2 ring-offset-zinc-950 scale-105"
                              : "opacity-80 hover:opacity-100"
                          }`}
                        />
                      );
                    })}
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-white/65">
                    <span>Custom</span>
                    <input
                      aria-label="Custom subtitle text color"
                      type="color"
                      value={subtitleSettings.textColorHex || "#FFFFFF"}
                      onChange={(e) =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          textColorHex: e.target.value,
                        })
                      }
                      className="h-6 w-7 cursor-pointer rounded bg-transparent p-0"
                    />
                  </label>
                </div>
              </SettingsSection>

              {/* Section: Background */}
              <SettingsSection title="Background">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {BG_COLOR_SWATCHES.map((swatch) => {
                        const active =
                          subtitleSettings.bgColor !== "none" &&
                          (subtitleSettings.bgColorHex || "#000000").toUpperCase() ===
                            swatch.hex;
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            aria-label={`Background ${swatch.label}`}
                            title={swatch.label}
                            onClick={() =>
                              onUpdateSubtitleSettings({
                                ...subtitleSettings,
                                bgColor: "black",
                                bgColorHex: swatch.hex,
                              })
                            }
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-6 w-6 rounded-full border border-white/25 transition ${
                              active
                                ? "ring-2 ring-[#F77700] ring-offset-2 ring-offset-zinc-950"
                                : "opacity-80 hover:opacity-100"
                            }`}
                          />
                        );
                      })}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSubtitleSettings({
                            ...subtitleSettings,
                            bgColor: "none",
                          })
                        }
                        className={`rounded-md px-2 py-1 text-[11px] transition ${
                          subtitleSettings.bgColor === "none"
                            ? "bg-white text-black font-medium"
                            : "bg-white/8 text-white/75 hover:bg-white/15"
                        }`}
                      >
                        None
                      </button>
                    </div>
                    <input
                      aria-label="Custom subtitle background color"
                      type="color"
                      value={subtitleSettings.bgColorHex || "#000000"}
                      onChange={(e) =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          bgColor: "black",
                          bgColorHex: e.target.value,
                        })
                      }
                      className="h-6 w-7 cursor-pointer rounded bg-transparent p-0"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-white/65">
                      <span>Background Opacity</span>
                      <span className="font-semibold tabular-nums text-white">
                        {subtitleSettings.bgOpacity}%
                      </span>
                    </div>
                    <input
                      aria-label="Subtitle background opacity"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={subtitleSettings.bgOpacity}
                      onChange={(e) =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          bgOpacity: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#F77700]"
                    />
                  </div>
                </div>
              </SettingsSection>

              {/* Section: Outline & Shadow */}
              <SettingsSection title="Outline & Shadow">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-white/65">Outline</span>
                    <div className="flex items-center gap-1">
                      {(["none", "thin", "bold"] as const).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            onUpdateSubtitleSettings({
                              ...subtitleSettings,
                              outline: style as SubtitleOutlineStyle,
                            })
                          }
                          className={`rounded-md px-2 py-1 text-[11px] capitalize transition ${
                            subtitleSettings.outline === style
                              ? "bg-white text-black font-medium"
                              : "bg-white/8 text-white/75 hover:bg-white/15"
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-white/65">Outline Color</span>
                    <div className="flex items-center gap-1.5">
                      {OUTLINE_COLOR_SWATCHES.map((swatch) => {
                        const active =
                          (subtitleSettings.outlineColorHex || "#000000").toUpperCase() ===
                          swatch.hex;
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            aria-label={`Outline color ${swatch.label}`}
                            onClick={() =>
                              onUpdateSubtitleSettings({
                                ...subtitleSettings,
                                outlineColorHex: swatch.hex,
                              })
                            }
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-5 w-5 rounded-full border border-white/25 ${
                              active
                                ? "ring-2 ring-[#F77700] ring-offset-1 ring-offset-zinc-950"
                                : ""
                            }`}
                          />
                        );
                      })}
                      <input
                        aria-label="Custom outline color"
                        type="color"
                        value={subtitleSettings.outlineColorHex || "#000000"}
                        onChange={(e) =>
                          onUpdateSubtitleSettings({
                            ...subtitleSettings,
                            outlineColorHex: e.target.value,
                          })
                        }
                        className="h-5 w-6 cursor-pointer rounded bg-transparent p-0"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-white/65">Shadow</span>
                    <div className="flex items-center gap-1">
                      {(["none", "soft", "strong"] as const).map((shadow) => (
                        <button
                          key={shadow}
                          type="button"
                          onClick={() =>
                            onUpdateSubtitleSettings({
                              ...subtitleSettings,
                              shadow: shadow as SubtitleShadowStyle,
                            })
                          }
                          className={`rounded-md px-2 py-1 text-[11px] capitalize transition ${
                            subtitleSettings.shadow === shadow
                              ? "bg-white text-black font-medium"
                              : "bg-white/8 text-white/75 hover:bg-white/15"
                          }`}
                        >
                          {shadow}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </SettingsSection>

              {/* Section: Position */}
              <SettingsSection title="Position">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-white/65">
                    <span>Vertical Position</span>
                    <span className="font-semibold tabular-nums text-white">
                      {subtitleSettings.positionPercent ?? 10}% from bottom
                    </span>
                  </div>
                  <input
                    aria-label="Subtitle vertical position"
                    type="range"
                    min={5}
                    max={85}
                    step={1}
                    value={subtitleSettings.positionPercent ?? 10}
                    onChange={(e) =>
                      onUpdateSubtitleSettings({
                        ...subtitleSettings,
                        positionPercent: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#F77700]"
                  />
                </div>
              </SettingsSection>

              {/* Section: Synchronization */}
              <SettingsSection title="Synchronization">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-white/70">
                      {describeDelayOffset(subtitleSettings.delayMs)}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
                      {formatDelaySeconds(subtitleSettings.delayMs)}
                    </span>
                  </div>

                  <input
                    aria-label="Subtitle synchronization delay slider"
                    type="range"
                    min={-5000}
                    max={5000}
                    step={50}
                    value={subtitleSettings.delayMs}
                    onChange={(e) =>
                      onUpdateSubtitleSettings({
                        ...subtitleSettings,
                        delayMs: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#F77700]"
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          delayMs: Math.max(-5000, subtitleSettings.delayMs - 100),
                        })
                      }
                      className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      -0.1s
                    </button>
                    <input
                      aria-label="Subtitle delay in seconds"
                      type="number"
                      step={0.05}
                      min={-5}
                      max={5}
                      value={delayInputText}
                      onChange={(e) => {
                        setDelayInputText(e.target.value);
                        const parsed = Number.parseFloat(e.target.value);
                        if (Number.isFinite(parsed)) {
                          const ms = Math.max(
                            -5000,
                            Math.min(5000, Math.round(parsed * 1000))
                          );
                          onUpdateSubtitleSettings({
                            ...subtitleSettings,
                            delayMs: ms,
                          });
                        }
                      }}
                      className="w-20 rounded-lg bg-white/10 px-2 py-1.5 text-center font-mono text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#F77700]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          delayMs: Math.min(5000, subtitleSettings.delayMs + 100),
                        })
                      }
                      className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      +0.1s
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSubtitleSettings({
                          ...subtitleSettings,
                          delayMs: 0,
                        })
                      }
                      className="ml-auto rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] text-white/80 hover:bg-white/15 hover:text-white"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </SettingsSection>

              {/* Upload + Reset All */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-medium text-white hover:bg-white/15"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload .srt/.vtt</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSubtitleSettings(DEFAULT_SUBTITLE_SETTINGS)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-3 py-2 text-xs text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SettingsRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm text-white/85 transition hover:bg-white/10 hover:text-white"
    >
      <span>{label}</span>
      <span className="flex items-center gap-1 text-xs text-white/55">
        <span className="max-w-[120px] truncate">{value}</span>
        <ChevronRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

function OptionButton({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition ${
        selected
          ? "bg-white/15 text-white"
          : "text-white/75 hover:bg-white/10 hover:text-white"
      }`}
    >
      <span>{label}</span>
      {selected && <Check className="h-4 w-4 text-white" />}
    </button>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-white/70">{label}</span>
      {children}
    </div>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2 rounded-xl bg-white/[0.04] p-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
        {title}
      </div>
      {children}
    </div>
  );
}
