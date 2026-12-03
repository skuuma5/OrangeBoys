"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export const DESCRIPTION_CHAR_LIMIT = 400

export function getTruncatedDescription(
  text: string,
  limit = DESCRIPTION_CHAR_LIMIT
): { displayText: string; isTruncated: boolean } {
  if (text.length <= limit) {
    return { displayText: text, isTruncated: false }
  }

  const slice = text.slice(0, limit)
  const lastSpace = slice.lastIndexOf(" ")
  const cut =
    lastSpace >= Math.floor(limit * 0.75) ? slice.slice(0, lastSpace) : slice

  return {
    displayText: `${cut.trimEnd()}...`,
    isTruncated: true,
  }
}

interface ExpandableDescriptionProps {
  text?: string | null
  limit?: number
  className?: string
  buttonClassName?: string
  resetKey?: string | number
  onExpandedChange?: (expanded: boolean) => void
}

/**
 * Displays a description with a 400-character threshold and "See more" / "See less"
 * toggle in a subtle grey-blue tone. Expands in normal flow downward without
 * shifting elements positioned above it.
 */
export function ExpandableDescription({
  text,
  limit = DESCRIPTION_CHAR_LIMIT,
  className,
  buttonClassName,
  resetKey,
  onExpandedChange,
}: ExpandableDescriptionProps) {
  const [expanded, setExpanded] = React.useState(false)
  const onExpandedChangeRef = React.useRef(onExpandedChange)
  onExpandedChangeRef.current = onExpandedChange

  React.useEffect(() => {
    setExpanded(false)
    onExpandedChangeRef.current?.(false)
  }, [resetKey, text])

  const normalized = text?.trim() || ""
  if (!normalized) return null

  const { displayText, isTruncated } = getTruncatedDescription(normalized, limit)

  const handleToggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    setExpanded((prev) => {
      const next = !prev
      onExpandedChangeRef.current?.(next)
      return next
    })
  }

  return (
    <p className={cn("break-words", className)}>
      <span>{expanded || !isTruncated ? normalized : displayText}</span>
      {isTruncated && (
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={expanded}
          className={cn(
            "ml-1.5 inline font-medium text-[#8ba4c4] underline-offset-4 transition-colors hover:text-[#b4c8e2] hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#8ba4c4]/60 rounded-sm",
            buttonClassName
          )}
        >
          {expanded ? "See less" : "See more"}
        </button>
      )}
    </p>
  )
}
