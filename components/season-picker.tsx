"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CustomSelect } from "@/components/ui/custom-select"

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
    <CustomSelect
      ariaLabel="Choose season"
      value={String(selectedSeason)}
      onChange={(val) => openSeason(Number(val))}
      options={seasons.map((season) => ({
        value: String(season.season_number),
        label: `Season ${season.season_number}`,
      }))}
    />
  )
}
