"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Calendar, Filter, SlidersHorizontal } from "lucide-react"
import { CustomSelect } from "@/components/ui/custom-select"

interface CatalogFiltersProps {
  mediaType: "movie" | "tv" | "anime"
}

const movieGenres = [
  ["28", "Action"],
  ["12", "Adventure"],
  ["35", "Comedy"],
  ["80", "Crime"],
  ["18", "Drama"],
  ["14", "Fantasy"],
  ["27", "Horror"],
  ["9648", "Mystery"],
  ["10749", "Romance"],
  ["878", "Science Fiction"],
  ["53", "Thriller"],
]

const tvGenres = [
  ["10759", "Action & Adventure"],
  ["16", "Animation"],
  ["35", "Comedy"],
  ["80", "Crime"],
  ["18", "Drama"],
  ["10751", "Family"],
  ["10762", "Kids"],
  ["9648", "Mystery"],
  ["10765", "Sci-Fi & Fantasy"],
  ["10768", "War & Politics"],
]

export function CatalogFilters({ mediaType }: CatalogFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const genreOptions = mediaType === "tv" || mediaType === "anime" ? tvGenres : movieGenres
  const selectedGenre = searchParams.get("genre") || ""
  const selectedSort = searchParams.get("sort") || "popular"
  const selectedYear = searchParams.get("year") || ""

  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from(
    { length: currentYear - 1979 },
    (_, idx) => String(currentYear - idx)
  )

  const updateParam = (name: "genre" | "sort" | "year", value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (!value || (value === "popular" && name === "sort")) {
      params.delete(name)
    } else {
      params.set(name, value)
    }
    const qs = params.toString()
    router.push(qs ? `?${qs}` : "?", { scroll: false })
  }

  const activeGenres =
    mediaType === "anime"
      ? [["16", "Animation"], ...tvGenres.filter(([id]) => id !== "16")]
      : genreOptions

  return (
    <div className="grid w-full grid-cols-3 items-center gap-1.5 sm:flex sm:w-auto sm:gap-2">
      <CustomSelect
        ariaLabel="Filter by genre"
        variant="pill"
        leadingIcon={<Filter className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
        value={selectedGenre}
        onChange={(val) => updateParam("genre", val)}
        className="w-full min-w-0 sm:w-auto"
        buttonClassName="gap-1 px-2.5 text-xs sm:gap-2 sm:px-3.5 sm:text-sm"
        options={[
          { value: "", label: "Genres" },
          ...activeGenres.map(([id, name]) => ({ value: id, label: name })),
        ]}
      />

      <CustomSelect
        ariaLabel="Filter by year"
        variant="pill"
        leadingIcon={<Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
        value={selectedYear}
        onChange={(val) => updateParam("year", val)}
        className="w-full min-w-0 sm:w-auto"
        buttonClassName="gap-1 px-2.5 text-xs sm:gap-2 sm:px-3.5 sm:text-sm"
        options={[
          { value: "", label: "Year" },
          ...yearOptions.map((yr) => ({ value: yr, label: yr })),
        ]}
      />

      <CustomSelect
        ariaLabel="Sort content"
        variant="pill"
        leadingIcon={<SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
        value={selectedSort}
        onChange={(val) => updateParam("sort", val)}
        className="w-full min-w-0 sm:w-auto"
        buttonClassName="gap-1 px-2.5 text-xs sm:gap-2 sm:px-3.5 sm:text-sm"
        options={[
          { value: "popular", label: "Popular" },
          { value: "rating", label: "Top Rated" },
          { value: "newest", label: "Newest" },
        ]}
        menuClassName="right-0 left-auto"
      />
    </div>
  )
}
