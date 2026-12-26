import { PrismaClient } from "@prisma/client"

const globalForPrisma = global as unknown as { prisma?: PrismaClient }

function getPooledDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL
  if (!raw) return undefined
  try {
    const parsed = new URL(raw)
    if (
      parsed.hostname.includes("pooler.supabase.com") &&
      !parsed.searchParams.has("connection_limit")
    ) {
      parsed.searchParams.set("connection_limit", "1")
      if (!parsed.searchParams.has("pool_timeout")) {
        parsed.searchParams.set("pool_timeout", "20")
      }
      return parsed.toString()
    }
  } catch {
    // Keep original URL if parsing fails
  }
  return raw
}

const cachedPrisma = globalForPrisma.prisma
const datasourceUrl = getPooledDatabaseUrl()

export const prisma =
  cachedPrisma && "watchlistItem" in cachedPrisma
    ? cachedPrisma
    : new PrismaClient({
        ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
        log:
          process.env.NODE_ENV === "development"
            ? ["query", "error", "warn"]
            : ["error"],
      })

globalForPrisma.prisma = prisma
