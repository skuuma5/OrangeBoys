"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown } from "lucide-react"

type Season = { id: number; season_number: number }

export function SeasonPicker({
  seriesId,
  activeSeason,
  seasons,
  basePath = "/series",
}: {
  seriesId: string
  activeSeason: number
  seasons: Season[]
  basePath?: string
}) {
  const router = useRouter()
  const [selectedSeason, setSelectedSeason] = useState(activeSeason)
  useEffect(() => setSelectedSeason(activeSeason), [activeSeason])

  const openSeason = (season: number) => {
    setSelectedSeason(season)
    router.push(`${basePath}/${seriesId}?season=${season}&episode=1#episodes`)
  }

  return (
    <div className="relative flex items-center">
        <select
          aria-label="Choose season"
          value={selectedSeason}
          onChange={(event) => openSeason(Number(event.target.value))}
          className="appearance-none rounded-lg border border-white/20 bg-black/50 px-4 py-2 pr-9 text-sm font-medium text-white outline-none transition-all duration-300 ease-in-out hover:border-primary/60 focus:border-primary focus:ring-1 focus:ring-primary/20 focus:bg-black/60"
        >
          {seasons.map((season) => <option key={season.id} value={season.season_number} className="bg-black/70 text-white/80 hover:bg-primary/20">Season {season.season_number}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-white/80 transition-colors duration-300" />
    </div>
  )
}
