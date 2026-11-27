"use client";

import * as React from "react";
import { useDragScroll } from "@/hooks/use-drag-scroll";

export function DragScrollRow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, isDragging, dragProps } = useDragScroll<HTMLDivElement>();
  return (
    <div
      ref={ref}
      {...dragProps}
      className={`${className} overflow-x-auto overflow-y-hidden select-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {children}
    </div>
  );
}
