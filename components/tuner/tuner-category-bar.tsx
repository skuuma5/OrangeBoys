"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import type { TunerCategory } from "./tuner-types";

interface TunerCategoryBarProps {
  categories: TunerCategory[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export function TunerCategoryBar({
  categories,
  selectedCategoryId,
  onSelectCategory,
}: TunerCategoryBarProps) {
  const { ref: scrollRef, isDragging, dragProps } =
    useDragScroll<HTMLDivElement>();
  const tabRefs = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [isOverflowing, setIsOverflowing] = React.useState(false);

  const updateScrollState = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setIsOverflowing(maxScrollLeft > 2);
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScrollLeft > 2 && el.scrollLeft < maxScrollLeft - 2);
  }, [scrollRef]);

  // Measure overflow & scroll arrows on mount, resize, and category list changes
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [categories, updateScrollState, scrollRef]);

  // Translate vertical mouse wheel into horizontal scroll without scrolling the page
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      const scale =
        e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1;
      const dy = e.deltaY * scale;
      const dx = e.deltaX * scale;

      if (Math.abs(dy) >= Math.abs(dx) && dy !== 0) {
        e.preventDefault();
        el.scrollLeft += dy;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [scrollRef]);

  const scrollTabIntoView = React.useCallback(
    (tabEl: HTMLElement | null) => {
      const container = scrollRef.current;
      if (!container || !tabEl) return;
      const containerRect = container.getBoundingClientRect();
      const tabRect = tabEl.getBoundingClientRect();
      const edgePad = 48;
      const visibleLeft = containerRect.left + edgePad;
      const visibleRight = containerRect.right - edgePad;

      if (tabRect.left < visibleLeft) {
        const delta = tabRect.left - visibleLeft;
        container.scrollTo({
          left: Math.max(0, container.scrollLeft + delta),
          behavior: "smooth",
        });
      } else if (tabRect.right > visibleRight) {
        const delta = tabRect.right - visibleRight;
        container.scrollTo({
          left: container.scrollLeft + delta,
          behavior: "smooth",
        });
      }
    },
    [scrollRef]
  );

  // Scroll the selected category into view when selectedCategoryId changes
  React.useEffect(() => {
    const tabEl = tabRefs.current.get(selectedCategoryId) ?? null;
    scrollTabIntoView(tabEl);
  }, [selectedCategoryId, categories.length, scrollTabIntoView]);

  const scrollByDirection = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(200, Math.round(el.clientWidth * 0.6));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const setTabRef = (id: string) => (el: HTMLButtonElement | null) => {
    if (el) {
      tabRefs.current.set(id, el);
    } else {
      tabRefs.current.delete(id);
    }
  };

  return (
    <div className="relative px-3.5 md:px-7">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label="Scroll categories left"
          className="absolute bottom-0 left-3.5 top-0 z-10 flex w-10 items-center justify-start bg-gradient-to-r from-[#0B0A09] via-[#0B0A09]/90 to-transparent pl-1 text-[#F4EFEA] transition hover:text-[#ED773C] focus-visible:outline-2 focus-visible:outline-[#ED773C] md:left-7"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      <div
        ref={scrollRef}
        {...dragProps}
        onScroll={updateScrollState}
        onFocusCapture={(e) => {
          const tab = (e.target as HTMLElement | null)?.closest<HTMLElement>(
            '[role="tab"]'
          );
          if (tab) {
            scrollTabIntoView(tab);
          }
        }}
        className={`hide-scrollbar flex select-none gap-1 overflow-x-auto touch-pan-x ${
          isOverflowing
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : ""
        }`}
        role="tablist"
        aria-label="Channel categories"
      >
        <button
          ref={setTabRef("all")}
          type="button"
          role="tab"
          aria-selected={selectedCategoryId === "all"}
          onClick={() => onSelectCategory("all")}
          className={`min-h-[44px] flex-none whitespace-nowrap border-t-[3px] px-3 py-1.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-[#ED773C] md:flex-1 ${
            selectedCategoryId === "all"
              ? "border-t-[#ED773C] text-[#F4EFEA]"
              : "border-t-[#3A302A] text-[#A79E96] hover:text-[#F4EFEA]"
          }`}
        >
          All
        </button>
        {categories.map((cat) => {
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              ref={setTabRef(cat.id)}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectCategory(cat.id)}
              className={`min-h-[44px] flex-none whitespace-nowrap border-t-[3px] px-3 py-1.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-[#ED773C] md:flex-1 ${
                active
                  ? "border-t-[#ED773C] text-[#F4EFEA]"
                  : "border-t-[#3A302A] text-[#A79E96] hover:text-[#F4EFEA]"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label="Scroll categories right"
          className="absolute bottom-0 right-3.5 top-0 z-10 flex w-10 items-center justify-end bg-gradient-to-l from-[#0B0A09] via-[#0B0A09]/90 to-transparent pr-1 text-[#F4EFEA] transition hover:text-[#ED773C] focus-visible:outline-2 focus-visible:outline-[#ED773C] md:right-7"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
