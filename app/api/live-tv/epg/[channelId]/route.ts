import { NextRequest, NextResponse } from "next/server";
import { getChannelEpg } from "@/lib/xtream/epg-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: { channelId: string } }
) {
  const channelId = context.params.channelId?.trim();
  if (!channelId) {
    return NextResponse.json({ error: "Missing channelId" }, { status: 400 });
  }

  const data = await getChannelEpg(channelId);
  return NextResponse.json(data);
}
