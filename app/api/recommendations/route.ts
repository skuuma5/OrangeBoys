import { NextRequest, NextResponse } from "next/server"
import { getMovieRecommendations, getTVRecommendations } from "@/lib/tmdb"
import type { Content } from "@/types"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id   = Number(searchParams.get("id"))
  const type = searchParams.get("type") ?? "movie"

  if (!id || isNaN(id)) return NextResponse.json({ items: [] })

  try {
    const raw: Content[] =
      type === "movie"
        ? await getMovieRecommendations(String(id)).catch((): Content[] => [])
        : await getTVRecommendations(String(id)).catch((): Content[] => [])

    const items = raw.slice(0, 6).map((c) => ({
      id: c.id,
      title: c.title,
      posterUrl: c.posterUrl,
      rating: c.rating ?? 0,
      type: c.type,
    }))

    return NextResponse.json({ items }, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    })
  } catch {
    return NextResponse.json({ items: [] })
  }
}
