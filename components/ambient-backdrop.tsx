"use client";

import * as React from "react";
import type { Content } from "@/types";

interface AmbientBackdropProps {
  items: Content[];
  activeIndex?: number;
  fadeBottom?: boolean;
}

type AmbientPalette = {
  primary: [number, number, number];
  secondary: [number, number, number];
  tertiary: [number, number, number];
};

const DEFAULT_PALETTE: AmbientPalette = {
  primary: [48, 36, 32],
  secondary: [36, 28, 28],
  tertiary: [28, 24, 26],
};

function bucketToRgb(bucket: number): [number, number, number] {
  return [
    (((bucket >> 8) & 0xf) << 4) + 8,
    (((bucket >> 4) & 0xf) << 4) + 8,
    ((bucket & 0xf) << 4) + 8,
  ];
}

function getDominantPalette(image: HTMLImageElement): AmbientPalette {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Could not create a canvas context for poster color extraction.");
  }

  canvas.width = 32;
  canvas.height = 32;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const buckets = new Map<number, number>();

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const brightness = (red + green + blue) / 3;

    if (pixels[index + 3] < 128 || brightness < 18 || brightness > 240) {
      continue;
    }

    const saturation = max === 0 ? 0 : (max - min) / max;
    const weight = 1 + saturation * 3.5;
    const key = ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);
    buckets.set(key, (buckets.get(key) || 0) + weight);
  }

  if (buckets.size === 0) {
    return DEFAULT_PALETTE;
  }

  const sorted = Array.from(buckets.entries()).sort((a, b) => b[1] - a[1]);
  const primary = bucketToRgb(sorted[0][0]);

  const secondaryEntry = sorted.find(([bucket]) => {
    const [r, g, b] = bucketToRgb(bucket);
    return Math.abs(r - primary[0]) + Math.abs(g - primary[1]) + Math.abs(b - primary[2]) > 80;
  });
  const secondary = secondaryEntry ? bucketToRgb(secondaryEntry[0]) : primary;

  const tertiaryEntry = sorted.find(([bucket]) => {
    const [r, g, b] = bucketToRgb(bucket);
    const diff1 = Math.abs(r - primary[0]) + Math.abs(g - primary[1]) + Math.abs(b - primary[2]);
    const diff2 = Math.abs(r - secondary[0]) + Math.abs(g - secondary[1]) + Math.abs(b - secondary[2]);
    return diff1 > 80 && diff2 > 80;
  });

  return {
    primary,
    secondary,
    tertiary: tertiaryEntry ? bucketToRgb(tertiaryEntry[0]) : secondary,
  };
}

/**
 * Shared Home-page ambient animated background.
 * Cycles through up to 7 items every 6 seconds behind page content without blocking interactions.
 */
export function AmbientBackdrop({
  items,
  activeIndex,
  fadeBottom = false,
}: AmbientBackdropProps) {
  const slides = React.useMemo(() => items.slice(0, 7), [items]);
  const [internalIndex, setInternalIndex] = React.useState(0);
  const [palette, setPalette] = React.useState<AmbientPalette>(DEFAULT_PALETTE);

  React.useEffect(() => {
    if (typeof activeIndex === "number" || slides.length < 2) return;
    const interval = window.setInterval(() => {
      setInternalIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [activeIndex, slides.length]);

  const currentIndex =
    typeof activeIndex === "number"
      ? activeIndex % Math.max(1, slides.length)
      : internalIndex % Math.max(1, slides.length);
  const current = slides[currentIndex];
  const posterUrl = current?.posterUrl || current?.backdropUrl || "";

  React.useEffect(() => {
    if (!posterUrl) {
      setPalette(DEFAULT_PALETTE);
      return;
    }

    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;

      try {
        setPalette(getDominantPalette(image));
      } catch (error) {
        console.warn("Could not extract the poster's dominant color:", error);
        setPalette(DEFAULT_PALETTE);
      }
    };
    image.onerror = () => {
      if (cancelled) return;
      console.warn(`Could not load poster for ambient background: ${posterUrl}`);
      setPalette(DEFAULT_PALETTE);
    };
    image.src = posterUrl;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [posterUrl]);

  if (!current) return null;

  const [r1, g1, b1] = palette.primary;
  const [r2, g2, b2] = palette.secondary;
  const [r3, g3, b3] = palette.tertiary;

  const baseRed = Math.round(r1 * 0.24);
  const baseGreen = Math.round(g1 * 0.24);
  const baseBlue = Math.round(b1 * 0.24);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
      style={{
        backgroundColor: `rgb(${baseRed}, ${baseGreen}, ${baseBlue})`,
        transition: "background-color 1100ms ease",
        ...(fadeBottom
          ? {
            maskImage:
              "linear-gradient(to bottom, black 60%, rgba(0,0,0,0.55) 86%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 60%, rgba(0,0,0,0.55) 86%, transparent 100%)",
          }
          : {}),
      }}
    >
      {/* Large full-viewport overlapping blurred ambient color washes */}
      <div
        className="absolute -left-[20%] -top-[20%] h-[85vh] w-[90vw] rounded-full blur-[120px] will-change-[background-color]"
        style={{
          backgroundColor: `rgba(${r1}, ${g1}, ${b1}, 0.52)`,
          transition: "background-color 1100ms ease",
        }}
      />
      <div
        className="absolute -right-[15%] top-[10%] h-[85vh] w-[85vw] rounded-full blur-[130px] will-change-[background-color]"
        style={{
          backgroundColor: `rgba(${r2}, ${g2}, ${b2}, 0.44)`,
          transition: "background-color 1100ms ease",
        }}
      />
      <div
        className="absolute -bottom-[25%] left-[10%] h-[80vh] w-[95vw] rounded-full blur-[140px] will-change-[background-color]"
        style={{
          backgroundColor: `rgba(${r3}, ${g3}, ${b3}, 0.42)`,
          transition: "background-color 1100ms ease",
        }}
      />
      {/* Subtle dark contrast veil to keep text and cards readable without crushing the color */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/35 to-black/55" />
    </div>
  );
}
