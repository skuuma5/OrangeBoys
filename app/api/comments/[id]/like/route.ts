import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Please log in to like comments" }, { status: 401 });
  }

  const comment = await prisma.comment.findUnique({ where: { id: params.id } });
  if (!comment) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  const existing = await prisma.commentLike.findUnique({
    where: {
      commentId_userId: {
        commentId: params.id,
        userId: session.user.id,
      },
    },
  });

  if (existing) {
    await prisma.commentLike.delete({ where: { id: existing.id } });
  } else {
    await prisma.commentLike.create({
      data: {
        commentId: params.id,
        userId: session.user.id,
      },
    });
  }

  const likeCount = await prisma.commentLike.count({
    where: { commentId: params.id },
  });

  return NextResponse.json({
    liked: !existing,
    likeCount,
  });
}
