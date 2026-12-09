"use client"

import * as React from "react"
import Link from "next/link"
import type { Content } from "@/types"
import { ChevronLeft, ChevronRight, Play, Star } from "lucide-react"
import { TiltedCard, TiltedCardLayer } from "@/components/tilted-card"
import { useDragScroll } from "@/hooks/use-drag-scroll"
import styles from "./anime-by-genre.module.css"

export type AnimeGenreCardData = {
  id: string
  name: string
  artworkAnimeId?: string
  accentColor: string
  items: Content[]
  artwork: Array<Pick<Content, "id" | "posterUrl" | "backdropUrl" | "hasPoster">>
  error?: boolean
}

const artworkPositions: Record<string, string> = {
  action: "center 38%",
  adventure: "center 36%",
  comedy: "center 42%",
  drama: "center 34%",
  fantasy: "center 38%",
  romance: "center 40%",
}

export function AnimeByGenre({ genres }: { genres: AnimeGenreCardData[] }) {
  const { ref: trackRef, isDragging, dragProps } = useDragScroll<HTMLDivElement>()
  const carouselRef = React.useRef<HTMLDivElement>(null)
  const [canScrollPrevious, setCanScrollPrevious] = React.useState(false)
  const [canScrollNext, setCanScrollNext] = React.useState(false)
  const usedArtworkIds = new Set<string>()
  const usedArtworkUrls = new Set<string>()
  const artworkByGenre = new Map<string, AnimeGenreCardData["artwork"][number]>()

  const moveRankHighlight = (row: HTMLLIElement) => {
    const list = row.parentElement
    if (!list) return

    list.querySelector("[data-rank-active='true']")?.removeAttribute("data-rank-active")
    row.dataset.rankActive = "true"
    list.style.setProperty("--rank-highlight-top", `${row.offsetTop}px`)
    list.style.setProperty("--rank-highlight-height", `${row.offsetHeight}px`)
    list.dataset.highlightActive = "true"
  }

  for (const genre of genres) {
    const isAvailable = (artwork: AnimeGenreCardData["artwork"][number]) =>
      artwork.hasPoster &&
      Boolean(artwork.backdropUrl) &&
      !usedArtworkIds.has(artwork.id) &&
      !usedArtworkUrls.has(artwork.posterUrl)
    const artwork =
      genre.artwork.find((item) => item.id === genre.artworkAnimeId && isAvailable(item)) ??
      genre.artwork.find(isAvailable)

    if (artwork) {
      usedArtworkIds.add(artwork.id)
      usedArtworkUrls.add(artwork.posterUrl)
      artworkByGenre.set(genre.id, artwork)
    }
  }

  React.useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const updateButtons = () => {
      setCanScrollPrevious(track.scrollLeft > 2)
      setCanScrollNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 2)
    }
    const resizeObserver = new ResizeObserver(updateButtons)

    track.addEventListener("scroll", updateButtons, { passive: true })
    resizeObserver.observe(track)
    if (carouselRef.current) resizeObserver.observe(carouselRef.current)
    window.addEventListener("resize", updateButtons)
    updateButtons()

    return () => {
      track.removeEventListener("scroll", updateButtons)
      resizeObserver.disconnect()
      window.removeEventListener("resize", updateButtons)
    }
  }, [trackRef])

  const scrollByCard = (direction: -1 | 1) => {
    const track = trackRef.current
    if (!track) return

    track.scrollBy({
      left: direction * Math.max(280, track.clientWidth * 0.72),
      behavior: "smooth",
    })
  }

  return (
    <section className={styles.section} aria-labelledby="anime-by-genre-title">
      <div className={styles.heading}>
        <h2 id="anime-by-genre-title" className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
          <span className="h-6 w-1.5 rounded-full bg-primary" />
          <span>Anime by Genre</span>
        </h2>
      </div>
      <div ref={carouselRef} className={styles.carousel}>
        <button
          type="button"
          className={`${styles.controlButton} ${styles.previousButton}`}
          aria-label="Show previous anime genres"
          disabled={!canScrollPrevious}
          onClick={() => scrollByCard(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <div
          ref={trackRef}
          {...dragProps}
          className={`${styles.track} select-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
          aria-label="Anime genres"
        >
          {genres.map((genre) => (
            <article className={styles.cardSlot} data-genre-card key={genre.id}>
              <TiltedCard
                label={`${genre.name} anime`}
                captionText={`${genre.name} — Top 5 Anime`}
                showTooltip={true}
                accentColor={genre.accentColor}
                front={
                  artworkByGenre.get(genre.id) ? (
                    <TiltedCardLayer depth={8} className={styles.frontArtwork}>
                      <img
                        src={artworkByGenre.get(genre.id)?.backdropUrl}
                        alt={`${genre.name} anime landscape artwork`}
                        className={styles.mainArtwork}
                        style={{ objectPosition: artworkPositions[genre.id] || "center" }}
                        loading="lazy"
                      />
                      <div className={styles.frontScrim} aria-hidden="true" />
                      <div className={styles.frontCopy}>
                        <span className={styles.frontEyebrow}>ANIME · TOP 5</span>
                        <h3>{genre.name}</h3>
                        <p>Five standout picks</p>
                        {genre.items[0] ? (
                          <Link
                            href={`/${genre.items[0].type === "movie" ? "movie" : "anime"}/${genre.items[0].id}?play=1#player`}
                            className={styles.playButton}
                            aria-label={`Play ${genre.items[0].title}`}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                          >
                            <Play aria-hidden="true" fill="currentColor" />
                            <span>Play</span>
                          </Link>
                        ) : null}
                      </div>
                    </TiltedCardLayer>
                  ) : null
                }
                backContent={
                  <div className={styles.backContent}>
                    <span className={styles.accentBar} aria-hidden="true" />
                    <header className={styles.backHeader}>
                      <span className={styles.rankBadge}>#5</span>
                      <div className={styles.backHeading}>
                        <h3>{genre.name}</h3>
                        <p className={styles.backMeta}>
                          Top 5 {genre.name} · {Math.min(genre.items.length, 5)} titles
                        </p>
                      </div>
                    </header>
                    <span className={styles.headerDivider} aria-hidden="true" />
                    {genre.items.length ? (
                      <ol
                        className={styles.rankList}
                        ref={(list) => {
                          if (!list || list.dataset.highlightInitialized === "true") return
                          const firstRow = list.querySelector("li")
                          if (!firstRow) return
                          list.style.setProperty("--rank-highlight-top", `${firstRow.offsetTop}px`)
                          list.style.setProperty("--rank-highlight-height", `${firstRow.offsetHeight}px`)
                          list.dataset.highlightInitialized = "true"
                        }}
                      >
                        {genre.items.slice(0, 5).map((anime, index) => (
                          <li
                            key={anime.id}
                            onPointerEnter={(event) => moveRankHighlight(event.currentTarget)}
                            onFocusCapture={(event) => moveRankHighlight(event.currentTarget)}
                          >
                            <span className={styles.rank}>{index + 1}</span>
                            <Link
                              href={`/${anime.type === "movie" ? "movie" : "anime"}/${anime.id}`}
                              className={styles.animeLink}
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => event.stopPropagation()}
                              title={`View ${anime.title}`}
                            >
                              {anime.title}
                            </Link>
                            <span className={styles.rating} aria-label={`Rating ${anime.rating}`}>
                              <Star aria-hidden="true" /> {anime.rating.toFixed(1)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className={styles.backEmpty}>
                        {genre.error ? "Could not load anime right now." : "No anime found for this genre."}
                      </p>
                    )}
                  </div>
                }
              />
            </article>
          ))}
        </div>
        <button
          type="button"
          className={`${styles.controlButton} ${styles.nextButton}`}
          aria-label="Show next anime genres"
          disabled={!canScrollNext}
          onClick={() => scrollByCard(1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
