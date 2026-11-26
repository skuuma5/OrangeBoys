import { NextResponse } from "next/server"
import { getYouTubeTrailerFeed } from "@/lib/tmdb"

export async function GET(request: Request) {
  const requestedPage = Number(new URL(request.url).searchParams.get("page") || 2)
  const page = Number.isInteger(requestedPage) && requestedPage > 1 && requestedPage <= 500 ? requestedPage : 2

  try {
    const trailers = await getYouTubeTrailerFeed(page)
    return NextResponse.json({ trailers })
  } catch {
    return NextResponse.json({ trailers: [] }, { status: 502 })
  }
}
