import * as React from "react"

/**
 * Subtle left and right viewport edge blur starting below the hero on main browse pages.
 */
export function PageEdgeBlur() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-30 !mt-0 w-10 backdrop-blur-[5px] md:w-14"
        style={{
          maskImage: "linear-gradient(to right, black 0%, rgba(0,0,0,0.45) 45%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to right, black 0%, rgba(0,0,0,0.45) 45%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-30 !mt-0 w-10 backdrop-blur-[5px] md:w-14"
        style={{
          maskImage: "linear-gradient(to left, black 0%, rgba(0,0,0,0.45) 45%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to left, black 0%, rgba(0,0,0,0.45) 45%, transparent 100%)",
        }}
      />
    </>
  )
}
