"use client"

import * as React from "react"
import { ArrowUp } from "lucide-react"

export const BACK_TO_TOP_THRESHOLD = 320

export function shouldShowBackToTop(scrollY: number): boolean {
  return scrollY > BACK_TO_TOP_THRESHOLD
}

/**
 * Floating "Back to top" button rendered at root level so it always stacks
 * above cards and page sections, and stays hidden near the top of the page.
 */
export function BackToTop() {
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    const updateVisibility = () => {
      setVisible(shouldShowBackToTop(window.scrollY))
    }

    updateVisibility()
    window.addEventListener("scroll", updateVisibility, { passive: true })
    return () => window.removeEventListener("scroll", updateVisibility)
  }, [])

  const handleClick = () => {
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-24 right-4 z-[60] flex h-11 w-11 items-center justify-center rounded-full border border-primary/60 bg-zinc-950/90 text-primary shadow-lg backdrop-blur-md transition-all duration-300 hover:bg-primary hover:text-white md:bottom-7 md:right-8 ${
        visible
          ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-3 scale-90 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  )
}
