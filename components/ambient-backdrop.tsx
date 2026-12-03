"use client";

import * as React from "react";
import type { Content } from "@/types";

interface AmbientBackdropProps {
  items: Content[];
  activeIndex?: number;
  fadeBottom?: boolean;
}

function getDominantColor(image: HTMLImageElement): [number, number, number] {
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
    const brightness = (red + green + blue) / 3;

    if (pixels[index + 3] < 128 || brightness < 20 || brightness > 238) {
      continue;
    }

    const key = ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }

  if (buckets.size === 0) {
    return [24, 24, 24];
  }

  const [dominantBucket] = Array.from(buckets.entries()).reduce((dominant, entry) =>
    entry[1] > dominant[1] ? entry : dominant
  );

  return [
    (((dominantBucket >> 8) & 0xf) << 4) + 8,
    (((dominantBucket >> 4) & 0xf) << 4) + 8,
    ((dominantBucket & 0xf) << 4) + 8,
  ];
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
  const [dominantColor, setDominantColor] = React.useState<[number, number, number]>([
    24, 24, 24,
  ]);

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
      setDominantColor([24, 24, 24]);
      return;
    }

    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;

      try {
        setDominantColor(getDominantColor(image));
      } catch (error) {
        console.warn("Could not extract the poster's dominant color:", error);
        setDominantColor([24, 24, 24]);
      }
    };
    image.onerror = () => {
      if (cancelled) return;
      console.warn(`Could not load poster for ambient background: ${posterUrl}`);
      setDominantColor([24, 24, 24]);
    };
    image.src = posterUrl;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [posterUrl]);

  if (!current) return null;

  const [red, green, blue] = dominantColor.map((channel) =>
    Math.round(channel * 0.34)
  );

  const backgroundStyle: React.CSSProperties = {
    backgroundColor: `rgb(${red}, ${green}, ${blue})`,
    backgroundImage:
      "linear-gradient(to bottom, rgba(5,5,5,0.08) 0%, rgba(5,5,5,0.74) 72%, #050505 100%)",
    transition: "background-color 900ms ease",
    ...(fadeBottom
      ? {
          maskImage:
            "linear-gradient(to bottom, black 55%, rgba(0,0,0,0.45) 82%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, black 55%, rgba(0,0,0,0.45) 82%, transparent 100%)",
        }
      : {}),
  };

  return (
    <div
      style={backgroundStyle}
      className="pointer-events-none fixed inset-0 -z-20 h-[100dvh] w-screen overflow-hidden"
    >
      {fadeBottom && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black via-black/75 to-transparent" />
      )}
    </div>
  );
}
