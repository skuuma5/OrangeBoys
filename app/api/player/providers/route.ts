import { NextResponse } from "next/server";
import { getProviderHealthSnapshot } from "@/lib/player/engine/health";
import { getAllProviders } from "@/lib/player/engine/registry";
import {
  RemoteBackendError,
  fetchProvidersFromRemoteBackend,
  getRemoteBackendConfig,
} from "@/lib/player/engine/remote-backend";
import { logPlayerWarning } from "@/lib/player/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const remoteConfig = getRemoteBackendConfig();
    if (remoteConfig.enabled) {
      const remoteData = await fetchProvidersFromRemoteBackend(remoteConfig);
      return NextResponse.json(remoteData, {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    }
  } catch (err) {
    if (err instanceof RemoteBackendError) {
      logPlayerWarning("api:providers:remote", err);
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: { "Cache-Control": "no-store" } }
      );
    }
    logPlayerWarning("api:providers", err);
    return NextResponse.json(
      { error: "Failed to fetch provider status" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }

  const providers = getAllProviders().map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    supportedTypes: p.supportedTypes,
    supportsMovies: p.supportsMovies,
    supportsTV: p.supportsTV,
    timeoutMs: p.timeoutMs,
    health: getProviderHealthSnapshot(p.id, p.name, p.status),
  }));

  return NextResponse.json(
    {
      providers,
      note: "Provider health and circuit-breaker state are instance-local and best-effort.",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
