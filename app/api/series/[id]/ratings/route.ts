import { NextResponse } from "next/server"
import { getTVEpisodeRatings } from "@/lib/tmdb"

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const seasons = await getTVEpisodeRatings(params.id)
    return NextResponse.json({ seasons })
  } catch {
    return NextResponse.json({ error: "Unable to load episode ratings" }, { status: 502 })
  }
}
