import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { XTREAM_USER_AGENT } from "@/lib/xtream/client";
import { verifySegmentToken } from "@/lib/xtream/crypto";
import { isValidM3u8Playlist, rewriteXtreamM3u8 } from "@/lib/xtream/m3u8";
import { xtreamRequest, xtreamStreamRequest } from "@/lib/xtream/ssrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  const channelId = searchParams.get("channelId")?.trim() || "";
  const kind = searchParams.get("kind")?.trim() || "segment";

  if (!token || !channelId) {
    return NextResponse.json({ error: "Missing token or channelId" }, { status: 400 });
  }

  const channel = await prisma.liveChannel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      isAvailable: true,
      provider: {
        select: {
          id: true,
          allowPrivateNetwork: true,
          isActive: true,
          isPublished: true,
        },
      },
    },
  });

  if (
    !channel ||
    !channel.isAvailable ||
    !channel.provider.isActive ||
    !channel.provider.isPublished
  ) {
    return NextResponse.json({ error: "Channel unavailable" }, { status: 404 });
  }

  const payload = verifySegmentToken(token, {
    channelId: channel.id,
    providerId: channel.provider.id,
  });

  if (!payload) {
    return NextResponse.json(
      { error: "Invalid or expired stream segment token" },
      { status: 403 }
    );
  }

  const policy = {
    allowPrivateNetwork: channel.provider.allowPrivateNetwork,
  };

  try {
    if (kind === "playlist") {
      const res = await xtreamRequest(
        payload.url,
        {
          headers: {
            "User-Agent": XTREAM_USER_AGENT,
            Accept: "application/vnd.apple.mpegurl, application/x-mpegurl, */*",
          },
          timeoutMs: 12_000,
          maxBytes: 2 * 1024 * 1024,
        },
        policy
      );

      if (res.status < 200 || res.status >= 300) {
        return NextResponse.json(
          { error: `Upstream playlist error (${res.status})` },
          { status: 502 }
        );
      }

      const bodyText = res.text();
      if (!isValidM3u8Playlist(bodyText)) {
        return NextResponse.json(
          { error: "Invalid nested HLS playlist" },
          { status: 415 }
        );
      }

      const rewritten = rewriteXtreamM3u8(bodyText, res.url, {
        channelId: channel.id,
        providerId: channel.provider.id,
      });

      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }

    const upstream = await xtreamStreamRequest(
      payload.url,
      {
        headers: {
          "User-Agent": XTREAM_USER_AGENT,
          Accept: "*/*",
        },
        timeoutMs: 20_000,
      },
      policy
    );

    if (upstream.status < 200 || upstream.status >= 300) {
      return NextResponse.json(
        { error: `Upstream segment error (${upstream.status})` },
        { status: 502 }
      );
    }

    const contentType =
      (Array.isArray(upstream.headers["content-type"])
        ? upstream.headers["content-type"][0]
        : upstream.headers["content-type"]) || "video/mp2t";

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to proxy stream segment",
      },
      { status: 502 }
    );
  }
}
