import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/xtream/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const publishSchema = z.object({
  isPublished: z.boolean(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-publish");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const parsed = publishSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const provider = await prisma.xtreamProvider.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true, _count: { select: { channels: true } } },
  });

  if (!provider) {
    return NextResponse.json(
      { error: "No Xtream provider configured." },
      { status: 404 }
    );
  }

  if (parsed.data.isPublished && provider._count.channels === 0) {
    return NextResponse.json(
      { error: "Import at least one channel before publishing to viewers." },
      { status: 400 }
    );
  }

  const updated = await prisma.xtreamProvider.update({
    where: { id: provider.id },
    data: { isPublished: parsed.data.isPublished },
    select: { id: true, isPublished: true },
  });

  return NextResponse.json({
    ok: true,
    isPublished: updated.isPublished,
  });
}
