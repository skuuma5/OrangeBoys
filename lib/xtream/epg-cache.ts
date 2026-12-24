import { prisma } from "@/lib/prisma";
import { fetchShortEpg, type EpgChannelData } from "./client";
import { decryptSecret } from "./crypto";

const EPG_TTL_MS = 2 * 60 * 1000;
const MAX_EPG_CACHE_ENTRIES = 2000;

interface EpgCacheEntry {
  expiresAt: number;
  data: EpgChannelData;
}

const epgCache = new Map<string, EpgCacheEntry>();

function setCachedEpg(channelId: string, data: EpgChannelData) {
  if (epgCache.size >= MAX_EPG_CACHE_ENTRIES) {
    const oldest = epgCache.keys().next().value;
    if (oldest) epgCache.delete(oldest);
  }
  epgCache.set(channelId, {
    expiresAt: Date.now() + EPG_TTL_MS,
    data,
  });
}

export function getCachedEpgIfFresh(channelId: string): EpgChannelData | null {
  const entry = epgCache.get(channelId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    epgCache.delete(channelId);
    return null;
  }
  return entry.data;
}

/**
 * Returns matching channel IDs from the server-side EPG cache whose current or
 * upcoming programme titles match the search query.
 */
export function searchCachedEpgChannelIds(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const now = Date.now();
  const matches: string[] = [];

  epgCache.forEach((entry, channelId) => {
    if (entry.expiresAt <= now) return;
    const hit =
      (entry.data.current?.title.toLowerCase().includes(q) ?? false) ||
      entry.data.upcoming.some((p) => p.title.toLowerCase().includes(q)) ||
      entry.data.slots.some((p) => p.title.toLowerCase().includes(q));
    if (hit) {
      matches.push(channelId);
    }
  });
  return matches;
}

/**
 * Fetches and caches EPG for a single published channel.
 */
export async function getChannelEpg(channelId: string): Promise<EpgChannelData> {
  const cached = getCachedEpgIfFresh(channelId);
  if (cached) return cached;

  const channel = await prisma.liveChannel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      externalStreamId: true,
      isAvailable: true,
      provider: {
        select: {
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
    return { current: null, upcoming: [], slots: [] };
  }

  try {
    const password = decryptSecret(channel.provider.passwordEncrypted);
    const data = await fetchShortEpg(
      {
        serverUrl: channel.provider.serverUrl,
        username: channel.provider.username,
        password,
        allowPrivateNetwork: channel.provider.allowPrivateNetwork,
      },
      channel.externalStreamId
    );
    setCachedEpg(channelId, data);
    return data;
  } catch {
    return { current: null, upcoming: [], slots: [] };
  }
}

/**
 * Fetches EPG only for the requested visible channel IDs, using cache first
 * and bounding upstream concurrency to avoid overloading the provider.
 */
export async function getBatchEpg(
  channelIds: string[]
): Promise<Record<string, EpgChannelData>> {
  const uniqueIds = Array.from(
    new Set(channelIds.map((id) => id.trim()).filter(Boolean))
  ).slice(0, 32);

  const result: Record<string, EpgChannelData> = {};
  const missingIds: string[] = [];

  for (const id of uniqueIds) {
    const cached = getCachedEpgIfFresh(id);
    if (cached) {
      result[id] = cached;
    } else {
      missingIds.push(id);
    }
  }

  if (missingIds.length === 0) {
    return result;
  }

  const channels = await prisma.liveChannel.findMany({
    where: {
      id: { in: missingIds },
      isAvailable: true,
      provider: { isActive: true, isPublished: true },
    },
    select: {
      id: true,
      externalStreamId: true,
      provider: {
        select: {
          serverUrl: true,
          username: true,
          passwordEncrypted: true,
          allowPrivateNetwork: true,
        },
      },
    },
  });

  const CONCURRENCY = 6;
  let index = 0;

  async function worker() {
    while (index < channels.length) {
      const ch = channels[index++];
      try {
        const password = decryptSecret(ch.provider.passwordEncrypted);
        const data = await fetchShortEpg(
          {
            serverUrl: ch.provider.serverUrl,
            username: ch.provider.username,
            password,
            allowPrivateNetwork: ch.provider.allowPrivateNetwork,
          },
          ch.externalStreamId
        );
        setCachedEpg(ch.id, data);
        result[ch.id] = data;
      } catch {
        result[ch.id] = { current: null, upcoming: [], slots: [] };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, channels.length) }, () =>
      worker()
    )
  );

  for (const id of missingIds) {
    if (!result[id]) {
      result[id] = { current: null, upcoming: [], slots: [] };
    }
  }

  return result;
}
