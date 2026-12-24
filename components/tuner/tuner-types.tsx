"use client";

import * as React from "react";

export interface TunerCategory {
  id: string;
  name: string;
  channelCount: number;
}

export interface TunerChannel {
  id: string;
  channelNumber: number;
  name: string;
  logoUrl: string | null;
  isAvailable: boolean;
  categoryId: string | null;
  categoryName: string | null;
}

export interface EpgProgram {
  title: string;
  description: string | null;
  startIso: string;
  endIso: string;
  isLive: boolean;
  progress: number;
}

export interface ChannelEpgData {
  current: EpgProgram | null;
  upcoming: EpgProgram[];
  slots: EpgProgram[];
}

export function formatLocalTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatClockNow(date: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return "";
  }
}

export function getMinutesLeft(endIso: string, nowMs: number): number {
  const diff = new Date(endIso).getTime() - nowMs;
  return Math.max(0, Math.ceil(diff / 60_000));
}

/**
 * Renders a channel's logo on a dark surface, or falls back to its channel number
 * when no logo is provided or the image fails to load.
 */
export function ChannelLogo({
  src,
  name,
  channelNumber,
  size = "md",
  className = "",
}: {
  src: string | null;
  name: string;
  channelNumber: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === "lg"
      ? "h-[54px] w-[96px] rounded-md text-lg"
      : size === "sm"
        ? "h-[32px] w-[56px] rounded text-xs"
        : "h-[46px] w-[82px] rounded-md text-sm";

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center overflow-hidden border border-[#2E2621] bg-[#221C18] p-1 font-bold text-[#F4EFEA] ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={`${name} logo`}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <span className="tabular-nums tracking-tight">{channelNumber}</span>
      )}
    </div>
  );
}
