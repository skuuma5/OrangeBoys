import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/xtream/admin-guard";
import { normalizeXtreamBaseUrl } from "@/lib/xtream/client";
import { guardXtreamUrl } from "@/lib/xtream/ssrf";
import {
  getDecryptedProviderCredentials,
  previewXtreamCategories,
} from "@/lib/xtream/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const testSchema = z.object({
  serverUrl: z.string().trim().min(3).max(512).optional(),
  username: z.string().trim().min(1).max(128).optional(),
  password: z.string().max(256).optional(),
  allowPrivateNetwork: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-test");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const { serverUrl, username, password, allowPrivateNetwork } = parsed.data;

    let creds;
    if (serverUrl && username && password && password.trim()) {
      const normalizedUrl = normalizeXtreamBaseUrl(serverUrl);
      guardXtreamUrl(normalizedUrl, {
        allowPrivateNetwork: Boolean(allowPrivateNetwork),
      });
      creds = {
        serverUrl: normalizedUrl,
        username,
        password,
        allowPrivateNetwork: Boolean(allowPrivateNetwork),
      };
    } else {
      const stored = await getDecryptedProviderCredentials();
      if (!stored) {
        return NextResponse.json(
          { error: "Enter Server URL, Username, and Password to test." },
          { status: 400 }
        );
      }
      creds = {
        serverUrl: serverUrl
          ? normalizeXtreamBaseUrl(serverUrl)
          : stored.credentials.serverUrl,
        username: username || stored.credentials.username,
        password:
          password && password.trim()
            ? password
            : stored.credentials.password,
        allowPrivateNetwork:
          allowPrivateNetwork ?? stored.credentials.allowPrivateNetwork,
      };
      guardXtreamUrl(creds.serverUrl, {
        allowPrivateNetwork: Boolean(creds.allowPrivateNetwork),
      });
    }

    const preview = await previewXtreamCategories(creds);
    return NextResponse.json(
      {
        ...preview.connection,
        categories: preview.categories,
        totalChannels: preview.totalChannels,
      },
      { status: preview.connection.ok ? 200 : 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        message: err instanceof Error ? err.message : "Connection test failed.",
      },
      { status: 400 }
    );
  }
}
