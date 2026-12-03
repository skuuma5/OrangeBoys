import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import {
  isWatchlistStatus,
  normalizeWatchlistStatus,
} from "@/lib/watchlist-status"

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ items: [] })

  const entries = await prisma.watchlistItem.findMany({
    where: { userId: session.user.id },
    include: { content: true },
    orderBy: { updatedAt: "desc" },
  })

  const items = entries.map((entry) => {
    const watchStatus = normalizeWatchlistStatus(entry.status)
    return {
      ...entry.content,
      id: entry.content.tmdbId || entry.content.id,
      tmdbId: entry.content.tmdbId || entry.content.id,
      genres: [],
      watchStatus,
      status: watchStatus,
    }
  })

  return NextResponse.json({ items })
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const tmdbId = String(body.tmdbId || "")
  const type = String(body.type || "movie")
  if (!tmdbId) {
    return NextResponse.json({ error: "TMDB id is required" }, { status: 400 })
  }

  const watchStatus = normalizeWatchlistStatus(body.status)

  let content = await prisma.content.findFirst({ where: { tmdbId, type } })
  if (!content) {
    content = await prisma.content.create({
      data: {
        title: String(body.title || "Untitled"),
        description: String(body.description || ""),
        type,
        releaseDate: String(body.releaseDate || ""),
        rating: Number(body.rating || 0),
        duration: body.duration ? String(body.duration) : null,
        backdropUrl: String(body.backdropUrl || ""),
        posterUrl: String(body.posterUrl || ""),
        tmdbId,
      },
    })
  }

  await prisma.watchlistItem.upsert({
    where: {
      userId_contentId: {
        userId: session.user.id,
        contentId: content.id,
      },
    },
    update: { status: watchStatus },
    create: {
      userId: session.user.id,
      contentId: content.id,
      status: watchStatus,
    },
  })

  return NextResponse.json({
    added: true,
    watchStatus,
    status: watchStatus,
    item: {
      ...content,
      id: content.tmdbId || content.id,
      tmdbId: content.tmdbId || content.id,
      genres: [],
      watchStatus,
      status: watchStatus,
    },
  })
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const tmdbId = String(body.tmdbId || "")
  const type = String(body.type || "movie")
  if (!tmdbId) {
    return NextResponse.json({ error: "TMDB id is required" }, { status: 400 })
  }
  if (!isWatchlistStatus(body.status)) {
    return NextResponse.json({ error: "Invalid watch status" }, { status: 400 })
  }

  const content = await prisma.content.findFirst({ where: { tmdbId, type } })
  if (!content) {
    return NextResponse.json({ error: "Content not found" }, { status: 404 })
  }

  await prisma.watchlistItem.upsert({
    where: {
      userId_contentId: {
        userId: session.user.id,
        contentId: content.id,
      },
    },
    update: { status: body.status },
    create: {
      userId: session.user.id,
      contentId: content.id,
      status: body.status,
    },
  })

  return NextResponse.json({
    updated: true,
    watchStatus: body.status,
    status: body.status,
  })
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const tmdbId = searchParams.get("tmdbId") || ""
  const type = searchParams.get("type") || "movie"

  const content = await prisma.content.findFirst({ where: { tmdbId, type } })
  if (content) {
    await prisma.watchlistItem.deleteMany({
      where: {
        userId: session.user.id,
        contentId: content.id,
      },
    })
  }

  return NextResponse.json({ removed: true })
}
