"use client";

import * as React from "react";

/**
 * Enables click-and-drag horizontal scrolling on a carousel container
 * without hijacking mouse wheel scrolling or breaking normal card clicks.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = React.useRef<T>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const stateRef = React.useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const st = stateRef.current;
      const el = ref.current;
      if (!st.active || !el) return;
      const dx = e.clientX - st.startX;
      if (Math.abs(dx) > 6) {
        st.didDrag = true;
        setIsDragging(true);
      }
      if (st.didDrag) {
        el.scrollLeft = st.startScrollLeft - dx;
      }
    };

    const handleMouseUp = () => {
      if (!stateRef.current.active) return;
      stateRef.current.active = false;
      setIsDragging(false);
      if (stateRef.current.didDrag) {
        window.setTimeout(() => {
          stateRef.current.didDrag = false;
        }, 60);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const onMouseDown = React.useCallback((e: React.MouseEvent<T>) => {
    if (e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    stateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
  }, []);

  const onClickCapture = React.useCallback((e: React.MouseEvent<T>) => {
    if (stateRef.current.didDrag) {
      e.preventDefault();
      e.stopPropagation();
      stateRef.current.didDrag = false;
    }
  }, []);

  const onDragStart = React.useCallback((e: React.DragEvent<T>) => {
    e.preventDefault();
  }, []);

  return {
    ref,
    isDragging,
    dragProps: {
      onMouseDown,
      onClickCapture,
      onDragStart,
    },
  };
}
