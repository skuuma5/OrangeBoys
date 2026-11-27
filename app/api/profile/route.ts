import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

function isValidAvatarUrl(url: string): boolean {
  if (url === "") return true
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" && parsed.hostname === "image.tmdb.org"
  } catch {
    return false
  }
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, image: true, role: true },
  })
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 })
  }
  return NextResponse.json(user)
}

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const hasName = typeof body.name === "string"
  const hasEmail = typeof body.email === "string"
  const hasImage = typeof body.image === "string"

  const data: { name?: string; email?: string; image?: string | null } = {}

  if (hasName || hasEmail) {
    const name = typeof body.name === "string" ? body.name.trim() : ""
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    if (!name || !email) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 })
    }
    data.name = name
    data.email = email
  }

  if (hasImage) {
    const image = body.image.trim()
    if (!isValidAvatarUrl(image)) {
      return NextResponse.json({ error: "Invalid avatar image URL" }, { status: 400 })
    }
    data.image = image || null
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No valid fields provided" }, { status: 400 })
  }

  try {
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data,
      select: { name: true, email: true, image: true },
    })
    return NextResponse.json(user)
  } catch {
    return NextResponse.json({ error: "Email is already in use or invalid" }, { status: 400 })
  }
}
