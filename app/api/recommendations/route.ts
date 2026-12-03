import { NextRequest, NextResponse } from "next/server"
import { getMovieRecommendations, getTVRecommendations } from "@/lib/tmdb"
import type { Content } from "@/types"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id   = Number(searchParams.get("id"))
  const type = searchParams.get("type") ?? "movie"
  const includeFullContent = searchParams.get("full") === "1"

  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "A valid content ID is required" }, { status: 400 })
  }
  if (type !== "movie" && type !== "tv") {
    return NextResponse.json({ error: "A valid content type is required" }, { status: 400 })
  }

  try {
    const raw: Content[] =
      type === "movie"
        ? await getMovieRecommendations(String(id))
        : await getTVRecommendations(String(id))

    if (includeFullContent) {
      return NextResponse.json({ items: raw.slice(0, 12) }, {
        headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
      })
    }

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
  } catch (error) {
    console.error("Recommendation lookup failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch recommendations" },
      { status: 502 }
    )
  }
}
