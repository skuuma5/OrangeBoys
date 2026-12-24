"use client";

import * as React from "react";
import { X } from "lucide-react";
import {
  ChannelLogo,
  formatLocalTime,
  type ChannelEpgData,
  type EpgProgram,
  type TunerChannel,
} from "./tuner-types";

interface TunerGuideProps {
  open: boolean;
  onClose: () => void;
  channels: TunerChannel[];
  selectedChannel: TunerChannel | null;
  categoryLabel: string;
  epgByChannel: Record<string, ChannelEpgData>;
  onEnsureEpgForChannels: (channelIds: string[]) => void;
  onTuneChannel: (channel: TunerChannel) => void;
}

const GUIDE_ROW_HEIGHT = 64;

export function TunerGuide({
  open,
  onClose,
  channels,
  selectedChannel,
  categoryLabel,
  epgByChannel,
  onEnsureEpgForChannels,
  onTuneChannel,
}: TunerGuideProps) {
  const [selectedSlot, setSelectedSlot] = React.useState<{
    channel: TunerChannel;
    program: EpgProgram | null;
  } | null>(null);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);

  // Update "now" line every 30s
  React.useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [open]);

  // Seed selected slot when opening
  React.useEffect(() => {
    if (!open) {
      setSelectedSlot(null);
      return;
    }
    const ch = selectedChannel ?? channels[0] ?? null;
    if (ch) {
      const epg = epgByChannel[ch.id];
      setSelectedSlot({
        channel: ch,
        program: epg?.current ?? epg?.slots?.[0] ?? null,
      });
    }
  }, [open, selectedChannel?.id]);

  // Timeline window: current hour - 1h to +3h (4-hour window)
  const windowStartMs = React.useMemo(() => {
    const d = new Date(nowMs);
    d.setMinutes(0, 0, 0);
    return d.getTime() - 60 * 60 * 1000;
  }, [Math.floor(nowMs / (15 * 60_000))]);
  const windowEndMs = windowStartMs + 4 * 60 * 60 * 1000;
  const windowSpanMs = windowEndMs - windowStartMs;

  const hourHeaders = React.useMemo(() => {
    return [0, 1, 2, 3].map((offset) => {
      const d = new Date(windowStartMs + offset * 60 * 60 * 1000);
      return new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d);
    });
  }, [windowStartMs]);

  const toPct = (ms: number) =>
    Math.max(0, Math.min(100, ((ms - windowStartMs) / windowSpanMs) * 100));

  // Virtualized visible rows for desktop timeline + on-demand EPG fetching
  const visibleStart = Math.max(0, Math.floor(scrollTop / GUIDE_ROW_HEIGHT) - 3);
  const visibleEnd = Math.min(
    channels.length,
    Math.ceil((scrollTop + 560) / GUIDE_ROW_HEIGHT) + 5
  );
  const visibleChannels = channels.slice(visibleStart, visibleEnd);

  React.useEffect(() => {
    if (!open) return;
    const ids = visibleChannels.map((c) => c.id);
    if (selectedChannel && !ids.includes(selectedChannel.id)) {
      ids.unshift(selectedChannel.id);
    }
    if (ids.length > 0) {
      onEnsureEpgForChannels(ids);
    }
  }, [open, visibleStart, visibleEnd, selectedChannel?.id]);

  if (!open) return null;

  const activeChannel = selectedSlot?.channel ?? selectedChannel ?? channels[0] ?? null;
  const activeProgram = selectedSlot?.program ?? null;
  const mobileChannel = selectedChannel ?? channels[0] ?? null;
  const mobileEpg = mobileChannel ? epgByChannel[mobileChannel.id] : undefined;
  const mobileSlots = mobileEpg?.slots?.length
    ? mobileEpg.slots
    : [
        ...(mobileEpg?.current ? [mobileEpg.current] : []),
        ...(mobileEpg?.upcoming ?? []),
      ];

  const isProgramLive = (p: EpgProgram) => {
    const s = new Date(p.startIso).getTime();
    const e = new Date(p.endIso).getTime();
    return s <= nowMs && e > nowMs;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Programme guide"
      className="fixed inset-0 z-50 flex flex-col bg-[#0B0A09] text-[#F4EFEA] md:pt-16"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#2E2621] px-4 py-3 md:px-7">
        <div className="flex items-baseline gap-2.5">
          <h2
            className="text-xl font-bold uppercase tracking-tight"
            style={{ fontFamily: "var(--font-ticket-display)" }}
          >
            Guide
          </h2>
          <span className="hidden text-sm text-[#A79E96] md:inline">
            {categoryLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2E2621] px-3.5 py-2 text-sm text-[#F4EFEA] transition hover:border-[#ED773C]"
        >
          <X className="h-4 w-4" />
          Close
        </button>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="flex-1 overflow-auto px-3.5 pb-4 md:px-7"
      >
        {/* Mobile: Selected channel vertical schedule */}
        <div className="md:hidden">
          {mobileChannel ? (
            <>
              <div className="flex items-center gap-3 py-3">
                <ChannelLogo
                  src={mobileChannel.logoUrl}
                  name={mobileChannel.name}
                  channelNumber={mobileChannel.channelNumber}
                  size="md"
                />
                <div>
                  <div className="font-bold">
                    {mobileChannel.channelNumber} {mobileChannel.name}
                  </div>
                  {mobileChannel.categoryName && (
                    <div className="text-xs text-[#A79E96]">
                      {mobileChannel.categoryName}
                    </div>
                  )}
                </div>
              </div>
              {mobileSlots.length > 0 ? (
                <div className="space-y-1.5">
                  {mobileSlots.map((slot) => {
                    const live = isProgramLive(slot);
                    const isPicked =
                      activeProgram?.startIso === slot.startIso &&
                      activeChannel?.id === mobileChannel.id;
                    return (
                      <button
                        key={slot.startIso}
                        type="button"
                        onClick={() =>
                          setSelectedSlot({ channel: mobileChannel, program: slot })
                        }
                        className={`block w-full rounded-md border px-3 py-2.5 text-left transition ${
                          isPicked
                            ? "border-[#ED773C] bg-[#2A1B12]"
                            : live
                              ? "border-[#7A4A30] bg-[#2A1B12]"
                              : "border-[#2E2621] bg-[#14110F]"
                        }`}
                      >
                        <span className="text-xs text-[#A79E96]">
                          {formatLocalTime(slot.startIso)} –{" "}
                          {formatLocalTime(slot.endIso)}
                          {live ? " · now" : ""}
                        </span>
                        <span className="mt-0.5 block text-sm font-medium text-[#F4EFEA]">
                          {slot.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-4 text-sm text-[#A79E96]">
                  No programme information for this channel.
                </p>
              )}
            </>
          ) : (
            <p className="py-6 text-sm text-[#A79E96]">No channels available.</p>
          )}
        </div>

        {/* Desktop: Virtualized Channel-vs-Time Timeline */}
        <div className="relative hidden min-w-[1000px] md:block">
          {/* Sticky Time Header */}
          <div className="sticky top-0 z-10 flex h-8 items-center border-b border-[#2E2621] bg-[#0B0A09] pl-[170px] text-xs text-[#A79E96]">
            {hourHeaders.map((label) => (
              <span key={label} className="flex-1 tabular-nums">
                {label}
              </span>
            ))}
          </div>

          <div
            className="relative"
            style={{ height: `${channels.length * GUIDE_ROW_HEIGHT}px` }}
          >
            {visibleChannels.map((ch, idx) => {
              const realIdx = visibleStart + idx;
              const epg = epgByChannel[ch.id];
              const slots = epg?.slots?.length
                ? epg.slots
                : [
                    ...(epg?.current ? [epg.current] : []),
                    ...(epg?.upcoming ?? []),
                  ];
              const visibleSlots = slots.filter((s) => {
                const startMs = new Date(s.startIso).getTime();
                const endMs = new Date(s.endIso).getTime();
                return endMs > windowStartMs && startMs < windowEndMs;
              });

              return (
                <div
                  key={ch.id}
                  style={{
                    position: "absolute",
                    top: `${realIdx * GUIDE_ROW_HEIGHT}px`,
                    height: `${GUIDE_ROW_HEIGHT}px`,
                    left: 0,
                    right: 0,
                  }}
                  className="flex border-t border-[#2E2621]"
                >
                  <div className="sticky left-0 z-10 flex w-[170px] shrink-0 items-center gap-2 bg-[#0B0A09] pr-2">
                    <ChannelLogo
                      src={ch.logoUrl}
                      name={ch.name}
                      channelNumber={ch.channelNumber}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold tabular-nums text-[#ED773C]">
                        {ch.channelNumber}
                      </div>
                      <div className="truncate text-xs text-[#F4EFEA]">
                        {ch.name}
                      </div>
                    </div>
                  </div>

                  <div className="relative flex-1">
                    {visibleSlots.length > 0 ? (
                      visibleSlots.map((slot) => {
                        const sMs = Math.max(
                          windowStartMs,
                          new Date(slot.startIso).getTime()
                        );
                        const eMs = Math.min(
                          windowEndMs,
                          new Date(slot.endIso).getTime()
                        );
                        const leftPct = toPct(sMs);
                        const widthPct = Math.max(2, toPct(eMs) - leftPct);
                        const live = isProgramLive(slot);
                        const isPicked =
                          activeChannel?.id === ch.id &&
                          activeProgram?.startIso === slot.startIso;

                        return (
                          <button
                            key={`${ch.id}-${slot.startIso}`}
                            type="button"
                            onClick={() =>
                              setSelectedSlot({ channel: ch, program: slot })
                            }
                            style={{
                              left: `${leftPct}%`,
                              width: `calc(${widthPct}% - 3px)`,
                            }}
                            className={`absolute bottom-1.5 top-1.5 overflow-hidden truncate rounded border px-2 py-1 text-left text-xs transition ${
                              isPicked
                                ? "border-[#ED773C] bg-[#2A1B12]"
                                : live
                                  ? "border-[#7A4A30] bg-[#2A1B12]"
                                  : "border-[#2E2621] bg-[#14110F] hover:border-[#ED773C]/70"
                            }`}
                          >
                            {slot.title}
                          </button>
                        );
                      })
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSlot({ channel: ch, program: null })
                        }
                        className="absolute inset-x-0 bottom-1.5 top-1.5 rounded border border-[#2E2621]/60 bg-[#14110F]/60 px-2.5 text-left text-xs text-[#A79E96]"
                      >
                        No programme information
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Orange "Now" Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 top-0 z-20 w-[2px] bg-[#ED773C]"
              style={{
                left: `calc(170px + (100% - 170px) * ${toPct(nowMs) / 100})`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Selected Programme Details Bar */}
      {activeChannel && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#2E2621] bg-[#14110F] px-4 py-3.5 md:px-7">
          {activeProgram ? (
            <>
              <div className="min-w-[220px] flex-1">
                <b className="block text-sm text-[#F4EFEA]">
                  {activeProgram.title}
                </b>
                <span className="text-xs text-[#A79E96]">
                  {activeChannel.channelNumber} {activeChannel.name} ·{" "}
                  {formatLocalTime(activeProgram.startIso)}–
                  {formatLocalTime(activeProgram.endIso)}
                </span>
                {activeProgram.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-[#A79E96]">
                    {activeProgram.description}
                  </p>
                )}
              </div>
              {isProgramLive(activeProgram) ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTuneChannel(activeChannel);
                  }}
                  className="min-h-[44px] rounded-md bg-[#ED773C] px-5 py-2 text-sm font-semibold text-[#160B04] transition hover:bg-[#ff8a4f]"
                >
                  Watch now
                </button>
              ) : (
                <span className="text-xs font-medium text-[#A79E96]">
                  Starts at {formatLocalTime(activeProgram.startIso)}
                </span>
              )}
            </>
          ) : (
            <>
              <div className="text-sm text-[#A79E96]">
                {activeChannel.name} has no programme information.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTuneChannel(activeChannel);
                }}
                className="min-h-[44px] rounded-md bg-[#ED773C] px-5 py-2 text-sm font-semibold text-[#160B04] transition hover:bg-[#ff8a4f]"
              >
                Watch channel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
