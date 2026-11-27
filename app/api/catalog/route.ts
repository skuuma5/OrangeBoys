import { NextRequest, NextResponse } from "next/server"
import { getCatalogContent, getDiscoverContent } from "@/lib/tmdb"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const mediaType = (searchParams.get("mediaType") || "movie") as "movie" | "tv" | "anime"
    const category = searchParams.get("category") || undefined
    const genre = searchParams.get("genre") || undefined
    const sort = searchParams.get("sort") || undefined
    const year = searchParams.get("year") || undefined
    const page = parseInt(searchParams.get("page") || "1", 10)

    let items = []
    if (category) {
      items = await getDiscoverContent(mediaType, category, page)
    } else {
      items = await getCatalogContent(mediaType, { genre, sort, year, page })
    }

    return NextResponse.json({
      items,
      page,
      hasMore: items.length > 0,
    })
  } catch (error: any) {
    console.error("Catalog API error:", error)
    return NextResponse.json(
      { error: "Failed to fetch content", items: [], hasMore: false },
      { status: 500 }
    )
  }
}
