import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildUpstreamStreamUrl,
  XTREAM_USER_AGENT,
} from "@/lib/xtream/client";
import { decryptSecret } from "@/lib/xtream/crypto";
import { isValidM3u8Playlist, rewriteXtreamM3u8 } from "@/lib/xtream/m3u8";
import { xtreamRequest } from "@/lib/xtream/ssrf";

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

  const channel = await prisma.liveChannel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      externalStreamId: true,
      isAvailable: true,
      provider: {
        select: {
          id: true,
          serverUrl: true,
          username: true,
          passwordEncrypted: true,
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
    return NextResponse.json(
      { error: "Channel is currently unavailable.", code: "STREAM_UNAVAILABLE" },
      { status: 404 }
    );
  }

  try {
    const password = decryptSecret(channel.provider.passwordEncrypted);
    const upstreamUrl = buildUpstreamStreamUrl(
      {
        serverUrl: channel.provider.serverUrl,
        username: channel.provider.username,
        password,
        allowPrivateNetwork: channel.provider.allowPrivateNetwork,
      },
      channel.externalStreamId,
      "m3u8"
    );

    const host = new URL(upstreamUrl).hostname.toLowerCase();
    const res = await xtreamRequest(
      upstreamUrl,
      {
        headers: {
          "User-Agent": XTREAM_USER_AGENT,
          Accept: "application/vnd.apple.mpegurl, application/x-mpegurl, */*",
        },
        timeoutMs: 12_000,
        maxBytes: 2 * 1024 * 1024,
      },
      {
        allowPrivateNetwork: channel.provider.allowPrivateNetwork,
        allowedHosts: new Set([host]),
      }
    );

    if (res.status < 200 || res.status >= 300) {
      return NextResponse.json(
        {
          error: "This channel is currently unavailable.",
          code: "STREAM_UNAVAILABLE",
        },
        { status: 502 }
      );
    }

    const bodyText = res.text();
    if (!isValidM3u8Playlist(bodyText)) {
      return NextResponse.json(
        {
          error:
            "This channel's provider does not serve a valid HLS (.m3u8) stream for web playback.",
          code: "UNSUPPORTED_STREAM_FORMAT",
        },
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
  } catch {
    return NextResponse.json(
      {
        error: "Failed to load live channel stream.",
        code: "STREAM_ERROR",
      },
      { status: 502 }
    );
  }
}
