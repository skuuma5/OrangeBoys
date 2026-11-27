import { NextResponse } from "next/server";
import { getProviderHealthSnapshot } from "@/lib/player/engine/health";
import { getAllProviders } from "@/lib/player/engine/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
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
