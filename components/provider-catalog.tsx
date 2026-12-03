"use client"

import * as React from "react"
import { ContentGrid } from "@/components/content-grid"
import LiquidEther from "@/components/LiquidEther"
import type { Content } from "@/types"

type ProviderCatalogProps = {
  providerName: string
  providerLogo?: string
  movies: Content[]
  series: Content[]
}

export function ProviderCatalog({
  providerName,
  providerLogo,
  movies,
  series,
}: ProviderCatalogProps) {
  const [activeTab, setActiveTab] = React.useState<"movie" | "series">("movie")
  const items = activeTab === "movie" ? movies : series
  const label = activeTab === "movie" ? "movies" : "series"

  return (
    <section className="provider-catalog relative isolate min-h-screen overflow-hidden pb-16">
      <div
        aria-hidden="true"
        className="provider-catalog__ambient pointer-events-auto absolute inset-0 z-0"
      >
        <LiquidEther
          autoDemo
          autoIntensity={2.2}
          autoSpeed={0.5}
          backgroundColor="transparent"
          bounceEdges={false}
          clickBurst
          colors={["#dc7d31", "#f97316", "#ff8700"]}
          cursorSize={100}
          intensity={1}
          intro
          lightMode={false}
          mouseForce={20}
          persistence={0.75}
          resolution={0.3}
          className="provider-catalog__liquid"
          style={{ width: "100%", height: "100%" }}
          viscosity={0}
        />
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/35 via-black/55 to-[#050505]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1800px] px-5 pt-28 sm:px-8 sm:pt-32 md:px-12 lg:px-16">
        <header className="flex items-center gap-4 sm:gap-5">
          {providerLogo ? (
            <img
              src={providerLogo}
              alt=""
              className="h-16 w-16 rounded-2xl object-cover shadow-xl ring-1 ring-white/15 sm:h-[76px] sm:w-[76px]"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/20 text-2xl font-black text-primary ring-1 ring-primary/40 sm:h-[76px] sm:w-[76px]">
              {providerName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-black uppercase tracking-[0.3em] text-primary sm:text-xs">
              Streaming provider
            </p>
            <h1 className="truncate text-3xl font-black tracking-tight text-white sm:text-5xl">
              {providerName}
            </h1>
          </div>
        </header>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div
            aria-label="Choose a content type"
            className="inline-flex rounded-full border border-white/10 bg-black/35 p-1 backdrop-blur-xl"
            role="tablist"
          >
            <button
              aria-controls="provider-content"
              aria-selected={activeTab === "movie"}
              className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                activeTab === "movie"
                  ? "bg-primary text-white shadow-lg"
                  : "text-white/65 hover:text-white"
              }`}
              onClick={() => setActiveTab("movie")}
              id="provider-tab-movie"
              role="tab"
              type="button"
            >
              Movies
            </button>
            <button
              aria-controls="provider-content"
              aria-selected={activeTab === "series"}
              className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                activeTab === "series"
                  ? "bg-primary text-white shadow-lg"
                  : "text-white/65 hover:text-white"
              }`}
              onClick={() => setActiveTab("series")}
              id="provider-tab-series"
              role="tab"
              type="button"
            >
              Series
            </button>
          </div>
          <p className="text-sm text-white/55">
            {items.length} {label} available
          </p>
        </div>

        <div
          aria-labelledby={`provider-tab-${activeTab}`}
          className="pt-6"
          id="provider-content"
          role="tabpanel"
        >
          {items.length > 0 ? (
            <ContentGrid items={items} />
          ) : (
            <p className="rounded-2xl border border-white/10 bg-black/25 px-5 py-12 text-center text-white/65 backdrop-blur-sm">
              No {label} are available for this provider right now.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
