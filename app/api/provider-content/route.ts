import { NextRequest, NextResponse } from "next/server"
import { getProviderContent } from "@/lib/tmdb"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const providerId = searchParams.get("providerId") || ""
  const mediaType = searchParams.get("mediaType")

  if (!/^\d{1,6}$/.test(providerId)) {
    return NextResponse.json({ error: "Invalid provider ID" }, { status: 400 })
  }

  if (mediaType !== "movie" && mediaType !== "tv") {
    return NextResponse.json({ error: "Invalid media type" }, { status: 400 })
  }

  try {
    const items = await getProviderContent(providerId, mediaType)
    return NextResponse.json({ items })
  } catch (error) {
    console.error("Provider content API error:", error)
    return NextResponse.json(
      { error: "Failed to load provider titles" },
      { status: 502 }
    )
  }
}
