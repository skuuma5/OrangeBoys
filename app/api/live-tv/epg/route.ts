import { NextRequest, NextResponse } from "next/server";
import { getBatchEpg } from "@/lib/xtream/epg-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("channelIds")?.trim() || "";
  if (!raw) {
    return NextResponse.json({ items: {} });
  }

  const channelIds = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (channelIds.length === 0) {
    return NextResponse.json({ items: {} });
  }

  const items = await getBatchEpg(channelIds);
  return NextResponse.json({ items });
}
