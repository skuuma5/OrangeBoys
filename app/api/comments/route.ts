import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CreateCommentSchema = z.object({
  tmdbId: z.string().regex(/^\d{1,12}$/, "Invalid content ID"),
  contentType: z.enum(["movie", "series", "anime"]),
  text: z.string().trim().min(1, "Comment cannot be empty").max(1000, "Comment is too long"),
  parentId: z.string().optional(), // for replies
});

const INCLUDE_USER = { user: { select: { id: true, name: true, image: true } }, likes: { select: { userId: true } } } as const;

function formatComment(row: any, currentUserId: string | null) {
  return {
    id: row.id,
    text: row.text,
    parentId: row.parentId ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    likeCount: row.likes?.length ?? 0,
    likedByMe: currentUserId ? (row.likes ?? []).some((l: any) => l.userId === currentUserId) : false,
    isOwner: currentUserId ? row.userId === currentUserId : false,
    user: {
      id: row.user.id,
      name: row.user.name || "OrangeBoys User",
      image: row.user.image || null,
    },
    replies: (row.replies ?? []).map((r: any) => formatComment(r, currentUserId)),
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tmdbId = searchParams.get("tmdbId") || "";
  const contentType = searchParams.get("contentType") || "";

  if (!/^\d{1,12}$/.test(tmdbId) || !["movie", "series", "anime"].includes(contentType)) {
    return NextResponse.json({ error: "Invalid query parameters" }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  const currentUserId = session?.user?.id || null;

  // Fetch only top-level comments; replies are nested
  const rows = await prisma.comment.findMany({
    where: { tmdbId, contentType, parentId: null },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      ...INCLUDE_USER,
      replies: {
        orderBy: { createdAt: "asc" },
        include: { ...INCLUDE_USER },
      },
    },
  });

  return NextResponse.json({ comments: rows.map((r) => formatComment(r, currentUserId)) });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Please log in to comment" }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  const parsed = CreateCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid comment" }, { status: 400 });
  }

  // If replying, verify parent exists
  if (parsed.data.parentId) {
    const parent = await prisma.comment.findUnique({ where: { id: parsed.data.parentId } });
    if (!parent) return NextResponse.json({ error: "Parent comment not found" }, { status: 404 });
  }

  const created = await prisma.comment.create({
    data: {
      tmdbId: parsed.data.tmdbId,
      contentType: parsed.data.contentType,
      text: parsed.data.text,
      userId: session.user.id,
      parentId: parsed.data.parentId ?? null,
    },
    include: { user: { select: { id: true, name: true, image: true } } },
  });

  return NextResponse.json(
    {
      comment: {
        id: created.id,
        text: created.text,
        parentId: created.parentId,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
        likeCount: 0,
        likedByMe: false,
        isOwner: true,
        replies: [],
        user: {
          id: created.user.id,
          name: created.user.name || "OrangeBoys User",
          image: created.user.image || null,
        },
      },
    },
    { status: 201 }
  );
}
