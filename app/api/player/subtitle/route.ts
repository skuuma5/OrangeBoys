import { NextRequest, NextResponse } from "next/server";
import { safeRequest } from "@/lib/player/security/ssrf";
import { convertSrtToVtt } from "@/lib/player/subtitles/srt-to-vtt";
import { TtlCache } from "@/lib/player/utils/cache";
import { logPlayerWarning } from "@/lib/player/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SUBTITLE_BYTES = 512 * 1024;
const VTT_CACHE = new TtlCache<string>(12 * 60 * 60 * 1000, 200);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const provider = searchParams.get("provider");
  const fileId = searchParams.get("fileId");

  if (provider !== "opensubtitles" || !fileId || !/^\d{1,12}$/.test(fileId)) {
    return NextResponse.json(
      { error: "Invalid subtitle parameters" },
      { status: 400 }
    );
  }

  const apiKey = process.env.OPENSUBTITLES_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "OpenSubtitles is not configured" },
      { status: 503 }
    );
  }

  const ua =
    process.env.OPENSUBTITLES_USER_AGENT?.trim() || "OrangeBoysPlayer v1.0";

  try {
    const cachedVtt = VTT_CACHE.get(fileId);
    if (cachedVtt) {
      return new NextResponse(cachedVtt, {
        status: 200,
        headers: {
          "Content-Type": "text/vtt; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // Request a temporary download link from OpenSubtitles API via SSRF-guarded safeRequest.
    const dlMetaRes = await safeRequest(
      "https://api.opensubtitles.com/api/v1/download",
      {
        method: "POST",
        headers: {
          "Api-Key": apiKey,
          "User-Agent": ua,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ file_id: Number(fileId) }),
        timeoutMs: 6_000,
        maxBytes: 64 * 1024,
      }
    );

    if (dlMetaRes.status < 200 || dlMetaRes.status >= 300) {
      let detail = "Subtitle download unavailable";
      try {
        const errJson = dlMetaRes.json<{ message?: string }>();
        if (errJson?.message) detail = errJson.message;
      } catch {
        // Ignore parse error
      }
      return NextResponse.json(
        { error: detail },
        { status: dlMetaRes.status === 406 || dlMetaRes.status === 429 ? 429 : 502 }
      );
    }

    const dlJson = dlMetaRes.json<{ link?: string }>();
    if (!dlJson.link) {
      return NextResponse.json(
        { error: "Subtitle link missing" },
        { status: 404 }
      );
    }

    // Fetch the actual subtitle text through our SSRF-guarded safeRequest.
    const subRes = await safeRequest(dlJson.link, {
      method: "GET",
      headers: { "User-Agent": ua },
      timeoutMs: 6_000,
      maxBytes: MAX_SUBTITLE_BYTES,
    });

    if (subRes.status < 200 || subRes.status >= 300) {
      return NextResponse.json(
        { error: "Failed to fetch subtitle file" },
        { status: 502 }
      );
    }

    const vtt = convertSrtToVtt(subRes.text());
    VTT_CACHE.set(fileId, vtt);
    return new NextResponse(vtt, {
      status: 200,
      headers: {
        "Content-Type": "text/vtt; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    logPlayerWarning("api:subtitle", err);
    return NextResponse.json(
      { error: "Failed to load subtitle" },
      { status: 500 }
    );
  }
}
