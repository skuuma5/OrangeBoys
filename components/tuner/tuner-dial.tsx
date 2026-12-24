"use client";

import * as React from "react";
import { ChannelLogo, type ChannelEpgData, type TunerChannel } from "./tuner-types";

interface TunerDialProps {
  channels: TunerChannel[];
  selectedChannel: TunerChannel | null;
  onAirChannel: TunerChannel | null;
  epgByChannel: Record<string, ChannelEpgData>;
  onSelect: (channel: TunerChannel) => void;
  onTune: (channel: TunerChannel) => void;
  onShowAllChannels: () => void;
}

const ITEM_WIDTH = 144;
const ROW_HEIGHT = 68;
const BUFFER = 6;

export function TunerDial({
  channels,
  selectedChannel,
  onAirChannel,
  epgByChannel,
  onSelect,
  onTune,
  onShowAllChannels,
}: TunerDialProps) {
  const dialRef = React.useRef<HTMLDivElement>(null);
  const mobileListRef = React.useRef<HTMLDivElement>(null);

  const [dialScrollLeft, setDialScrollLeft] = React.useState(0);
  const [dialWidth, setDialWidth] = React.useState(1200);
  const [mobileScrollTop, setMobileScrollTop] = React.useState(0);
  const wheelAtRef = React.useRef(0);
  const dragRef = React.useRef<{ x: number } | null>(null);
  const mobileScrollTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressMobileScrollRef = React.useRef(false);

  const selectedIndex = React.useMemo(() => {
    if (!selectedChannel) return -1;
    return channels.findIndex((c) => c.id === selectedChannel.id);
  }, [channels, selectedChannel]);

  // Measure horizontal dial container width
  React.useEffect(() => {
    const el = dialRef.current;
    if (!el) return;
    setDialWidth(el.clientWidth || 1200);
    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0) setDialWidth(el.clientWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Center selected channel in both horizontal dial and mobile vertical list
  React.useEffect(() => {
    if (selectedIndex < 0) return;

    const dialEl = dialRef.current;
    if (dialEl && dialEl.clientWidth > 0) {
      const targetLeft = selectedIndex * ITEM_WIDTH;
      if (Math.abs(dialEl.scrollLeft - targetLeft) > 4) {
        dialEl.scrollTo({ left: targetLeft, behavior: "smooth" });
      }
    }

    const listEl = mobileListRef.current;
    if (listEl && listEl.clientHeight > 0) {
      const targetTop = selectedIndex * ROW_HEIGHT;
      if (Math.abs(listEl.scrollTop - targetTop) > 4) {
        suppressMobileScrollRef.current = true;
        listEl.scrollTo({ top: targetTop, behavior: "smooth" });
        setTimeout(() => {
          suppressMobileScrollRef.current = false;
        }, 300);
      }
    }
  }, [selectedIndex]);

  // Virtualized slice for horizontal dial
  const hStart = Math.max(0, Math.floor(dialScrollLeft / ITEM_WIDTH) - BUFFER);
  const hEnd = Math.min(
    channels.length,
    Math.ceil((dialScrollLeft + dialWidth) / ITEM_WIDTH) + BUFFER
  );
  const visibleDialChannels = channels.slice(hStart, hEnd);

  // Virtualized slice for mobile vertical list (viewport 204px)
  const vStart = Math.max(0, Math.floor(mobileScrollTop / ROW_HEIGHT) - BUFFER);
  const vEnd = Math.min(
    channels.length,
    Math.ceil((mobileScrollTop + 204) / ROW_HEIGHT) + BUFFER
  );
  const visibleMobileChannels = channels.slice(vStart, vEnd);

  const moveSelection = React.useCallback(
    (delta: number) => {
      if (!channels.length) return;
      const cur = selectedIndex >= 0 ? selectedIndex : 0;
      const next = Math.max(0, Math.min(channels.length - 1, cur + delta));
      if (channels[next]) onSelect(channels[next]);
    },
    [channels, selectedIndex, onSelect]
  );

  // Pointer drag on desktop dial
  React.useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      if (dragRef.current.x - e.clientX > 70) {
        moveSelection(1);
        dragRef.current.x = e.clientX;
      } else if (e.clientX - dragRef.current.x > 70) {
        moveSelection(-1);
        dragRef.current.x = e.clientX;
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [moveSelection]);

  if (channels.length === 0) {
    return (
      <div className="mx-auto px-4 py-8 text-center">
        <p className="font-semibold text-[#F4EFEA]">Nothing on this band</p>
        <p className="mt-1 text-sm text-[#A79E96]">
          This category has no channels yet.
        </p>
        <button
          type="button"
          onClick={onShowAllChannels}
          className="mt-3 min-h-[44px] rounded-md border border-[#2E2621] px-4 py-2 text-sm font-medium text-[#F4EFEA] transition hover:border-[#ED773C]"
        >
          Show all channels
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Horizontal Snapping Dial */}
      <div className="relative mt-2 hidden md:block">
        <div
          ref={dialRef}
          onScroll={(e) => setDialScrollLeft(e.currentTarget.scrollLeft)}
          onWheel={(e) => {
            e.preventDefault();
            const now = Date.now();
            if (now - wheelAtRef.current < 140) return;
            wheelAtRef.current = now;
            moveSelection(Math.sign(e.deltaY || e.deltaX));
          }}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse") {
              dragRef.current = { x: e.clientX };
            }
          }}
          className="hide-scrollbar flex cursor-grab overflow-x-auto scroll-smooth [scroll-snap-type:x_mandatory]"
          style={{
            paddingLeft: "calc(50% - 72px)",
            paddingRight: "calc(50% - 72px)",
          }}
          role="listbox"
          aria-label="Channel dial"
        >
          <div
            className="relative flex shrink-0"
            style={{ width: `${channels.length * ITEM_WIDTH}px`, height: "136px" }}
          >
            {visibleDialChannels.map((ch, idx) => {
              const realIdx = hStart + idx;
              const isSelected = ch.id === selectedChannel?.id;
              const isOnAir = ch.id === onAirChannel?.id;

              return (
                <button
                  key={ch.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  aria-label={`${ch.channelNumber} ${ch.name}`}
                  onClick={() => onSelect(ch)}
                  onDoubleClick={() => onTune(ch)}
                  style={{
                    position: "absolute",
                    left: `${realIdx * ITEM_WIDTH}px`,
                    width: `${ITEM_WIDTH}px`,
                  }}
                  className={`group flex flex-col items-center gap-1.5 border-0 p-0 transition-[opacity,transform] duration-200 [scroll-snap-align:center] focus-visible:outline-2 focus-visible:outline-[#ED773C] ${
                    isSelected
                      ? "opacity-100"
                      : "opacity-70 hover:-translate-y-1 hover:opacity-100"
                  }`}
                >
                  <span className="h-4 text-[11px] font-semibold text-[#ED773C]">
                    {isOnAir ? "● ON AIR" : ""}
                  </span>
                  <ChannelLogo
                    src={ch.logoUrl}
                    name={ch.name}
                    channelNumber={ch.channelNumber}
                    size="lg"
                    className={
                      isSelected
                        ? "outline outline-2 outline-offset-[3px] outline-[#ED773C]"
                        : ""
                    }
                  />
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      isSelected ? "text-[#ED773C]" : "text-[#F4EFEA]"
                    }`}
                    style={{ fontFamily: "var(--font-ticket-display)" }}
                  >
                    {ch.channelNumber}
                  </span>
                  <span
                    className="h-[26px] w-[144px]"
                    style={{
                      background:
                        "repeating-linear-gradient(90deg, #66574b 0 1px, transparent 1px 18px)",
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>
        {/* Fixed Center Orange Needle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-[calc(50%-1px)] h-[30px] w-[2px] bg-[#ED773C]"
        />
      </div>

      {/* Mobile Vertical Snapping Channel List (Middle row = selection) */}
      <div
        ref={mobileListRef}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          setMobileScrollTop(top);
          if (suppressMobileScrollRef.current) return;
          if (mobileScrollTimerRef.current) {
            clearTimeout(mobileScrollTimerRef.current);
          }
          mobileScrollTimerRef.current = setTimeout(() => {
            const idx = Math.max(
              0,
              Math.min(channels.length - 1, Math.round(top / ROW_HEIGHT))
            );
            const target = channels[idx];
            if (target && target.id !== selectedChannel?.id) {
              onSelect(target);
            }
          }, 110);
        }}
        className="hide-scrollbar mt-2 block h-[204px] overflow-y-auto py-[68px] [scroll-snap-type:y_mandatory] md:hidden"
        role="listbox"
        aria-label="Channel list"
      >
        <div
          className="relative w-full"
          style={{ height: `${channels.length * ROW_HEIGHT}px` }}
        >
          {visibleMobileChannels.map((ch, idx) => {
            const realIdx = vStart + idx;
            const isSelected = ch.id === selectedChannel?.id;
            const isOnAir = ch.id === onAirChannel?.id;
            const currentProg = epgByChannel[ch.id]?.current?.title;

            return (
              <button
                key={ch.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(ch)}
                onDoubleClick={() => onTune(ch)}
                style={{
                  position: "absolute",
                  top: `${realIdx * ROW_HEIGHT}px`,
                  height: `${ROW_HEIGHT}px`,
                }}
                className={`flex w-full items-center gap-3 border-l-4 px-3.5 text-left transition-colors [scroll-snap-align:center] ${
                  isSelected
                    ? "border-l-[#ED773C] bg-[#231A13]"
                    : "border-l-transparent bg-transparent"
                }`}
              >
                <b
                  className="w-10 shrink-0 text-base font-bold tabular-nums text-[#F4EFEA]"
                  style={{ fontFamily: "var(--font-ticket-display)" }}
                >
                  {ch.channelNumber}
                </b>
                <ChannelLogo
                  src={ch.logoUrl}
                  name={ch.name}
                  channelNumber={ch.channelNumber}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-[#F4EFEA]">
                    {ch.name}
                  </span>
                  <span className="block truncate text-xs text-[#A79E96]">
                    {currentProg || "Live"}
                  </span>
                </span>
                {isOnAir && (
                  <span className="shrink-0 text-sm text-[#ED773C]" aria-label="On air">
                    ●
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
