import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/xtream/admin-guard";
import { syncXtreamLiveContent } from "@/lib/xtream/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const syncBodySchema = z.object({
  selectedCategoryExternalIds: z.array(z.string().min(1)).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-sync");
  if (!auth.ok) return auth.response;

  const provider = await prisma.xtreamProvider.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  if (!provider) {
    return NextResponse.json(
      { error: "No active Xtream provider configured. Save one first." },
      { status: 404 }
    );
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = syncBodySchema.safeParse(rawBody);
  const selectedCategoryExternalIds = parsed.success
    ? parsed.data.selectedCategoryExternalIds
    : undefined;

  const wantsStream =
    new URL(request.url).searchParams.get("stream") === "1" ||
    request.headers.get("accept")?.includes("application/x-ndjson");

  if (!wantsStream) {
    try {
      const result = await syncXtreamLiveContent(provider.id, {
        selectedCategoryExternalIds,
      });
      return NextResponse.json(result);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to synchronize Live TV channels.",
        },
        { status: 500 }
      );
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const write = (payload: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(payload) + "\n"));
      };
      try {
        const result = await syncXtreamLiveContent(provider.id, {
          selectedCategoryExternalIds,
          onProgress: (progress) => {
            write({ type: "progress", ...progress });
          },
        });
        write({ type: "done", ...result });
      } catch (err) {
        write({
          type: "error",
          error:
            err instanceof Error
              ? err.message
              : "Failed to synchronize Live TV channels.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
