import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/xtream/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const orderSchema = z.object({
  orderedExternalIds: z.array(z.string().min(1)).min(1).max(5000),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-order");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid category order payload." },
      { status: 400 }
    );
  }

  const provider = await prisma.xtreamProvider.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  if (!provider) {
    return NextResponse.json(
      { error: "No active Xtream provider found." },
      { status: 404 }
    );
  }

  const seen = new Set<string>();
  const uniqueIds: string[] = [];
  for (const id of parsed.data.orderedExternalIds) {
    if (!seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  const values = uniqueIds.map(
    (externalId, idx) => Prisma.sql`(${externalId}::text, ${idx}::int)`
  );

  await prisma.$executeRaw`
    UPDATE "LiveCategory" AS c
    SET "sortOrder" = v."sortOrder",
        "updatedAt" = NOW()
    FROM (VALUES ${Prisma.join(values)}) AS v("externalId", "sortOrder")
    WHERE c."providerId" = ${provider.id}
      AND c."externalId" = v."externalId"
  `;

  return NextResponse.json({ ok: true, updatedCount: uniqueIds.length });
}
