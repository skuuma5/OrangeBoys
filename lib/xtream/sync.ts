import { prisma } from "@/lib/prisma";
import { decryptSecret } from "./crypto";
import {
  fetchLiveCategories,
  fetchLiveStreams,
  testXtreamConnection,
  type XtreamConnectionResult,
  type XtreamCredentials,
} from "./client";

export interface SyncProgress {
  phase: "connecting" | "fetching" | "categories" | "channels" | "cleanup" | "done";
  imported: number;
  total: number;
  categoriesCount: number;
  message?: string;
}

export interface SyncResult {
  categoriesCount: number;
  channelsCount: number;
  removedChannelsCount: number;
  partialFailures: number;
  syncedAt: string;
}

export interface CategoryPreviewItem {
  externalId: string;
  name: string;
  channelCount: number;
}

export async function getDecryptedProviderCredentials(providerId?: string): Promise<{
  provider: {
    id: string;
    name: string;
    serverUrl: string;
    username: string;
    allowPrivateNetwork: boolean;
    isActive: boolean;
    isPublished: boolean;
    lastSyncedAt: Date | null;
    lastStatus: string | null;
    lastError: string | null;
  };
  credentials: XtreamCredentials;
} | null> {
  const provider = providerId
    ? await prisma.xtreamProvider.findUnique({ where: { id: providerId } })
    : await prisma.xtreamProvider.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
      });

  if (!provider) return null;

  const password = decryptSecret(provider.passwordEncrypted);
  return {
    provider,
    credentials: {
      serverUrl: provider.serverUrl,
      username: provider.username,
      password,
      allowPrivateNetwork: provider.allowPrivateNetwork,
    },
  };
}

/**
 * Tests connection and previews available Live TV categories + channel counts
 * without modifying the database.
 */
export async function previewXtreamCategories(creds: XtreamCredentials): Promise<{
  connection: XtreamConnectionResult;
  categories: CategoryPreviewItem[];
  totalChannels: number;
}> {
  const connection = await testXtreamConnection(creds);
  if (!connection.ok) {
    return { connection, categories: [], totalChannels: 0 };
  }

  const [categories, streams] = await Promise.all([
    fetchLiveCategories(creds),
    fetchLiveStreams(creds),
  ]);

  const counts = new Map<string, number>();
  for (const ch of streams) {
    if (ch.categoryExternalId) {
      counts.set(
        ch.categoryExternalId,
        (counts.get(ch.categoryExternalId) ?? 0) + 1
      );
    }
  }

  return {
    connection,
    categories: categories.map((cat) => ({
      externalId: cat.externalId,
      name: cat.name,
      channelCount: counts.get(cat.externalId) ?? 0,
    })),
    totalChannels: streams.length,
  };
}

/**
 * Synchronizes Live TV categories and channels from the configured Xtream provider
 * without creating duplicate records. Does NOT import VOD, movies, or series.
 */
export async function syncXtreamLiveContent(
  providerId: string,
  options?: {
    selectedCategoryExternalIds?: string[];
    onProgress?: (progress: SyncProgress) => void;
  }
): Promise<SyncResult> {
  const loaded = await getDecryptedProviderCredentials(providerId);
  if (!loaded) {
    throw new Error("Xtream provider not found");
  }

  const { provider, credentials } = loaded;
  const emit = options?.onProgress;

  emit?.({
    phase: "connecting",
    imported: 0,
    total: 0,
    categoriesCount: 0,
    message: "Testing provider connection…",
  });

  const conn = await testXtreamConnection(credentials);
  if (!conn.ok) {
    await prisma.xtreamProvider.update({
      where: { id: provider.id },
      data: {
        lastStatus: conn.status,
        lastError: conn.message,
      },
    });
    throw new Error(conn.message);
  }

  emit?.({
    phase: "fetching",
    imported: 0,
    total: 0,
    categoriesCount: 0,
    message: "Fetching live categories and channels…",
  });

  const [categories, allStreams] = await Promise.all([
    fetchLiveCategories(credentials),
    fetchLiveStreams(credentials),
  ]);

  const selectedSet =
    options?.selectedCategoryExternalIds &&
    options.selectedCategoryExternalIds.length > 0
      ? new Set(options.selectedCategoryExternalIds)
      : null;

  const streams = selectedSet
    ? allStreams.filter(
        (s) => s.categoryExternalId && selectedSet.has(s.categoryExternalId)
      )
    : allStreams;

  const syncedAt = new Date();
  const categoryMap = new Map<string, string>();
  const externalCatIds = new Set<string>();

  emit?.({
    phase: "categories",
    imported: 0,
    total: streams.length,
    categoriesCount: selectedSet ? selectedSet.size : categories.length,
    message: "Saving categories…",
  });

  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];
    externalCatIds.add(cat.externalId);
    const isSelected = selectedSet ? selectedSet.has(cat.externalId) : true;
    const saved = await prisma.liveCategory.upsert({
      where: {
        providerId_externalId: {
          providerId: provider.id,
          externalId: cat.externalId,
        },
      },
      create: {
        providerId: provider.id,
        externalId: cat.externalId,
        name: cat.name,
        sortOrder: i,
        isSelected,
      },
      update: {
        name: cat.name,
        sortOrder: i,
        isSelected,
      },
      select: { id: true, externalId: true },
    });
    if (isSelected) {
      categoryMap.set(saved.externalId, saved.id);
    }
  }

  const activeStreamIds = new Set<string>();
  const BATCH_SIZE = 50;
  let importedCount = 0;
  let partialFailures = 0;

  for (let i = 0; i < streams.length; i += BATCH_SIZE) {
    const batch = streams.slice(i, i + BATCH_SIZE);
    try {
      await prisma.$transaction(
        batch.map((ch) => {
          activeStreamIds.add(ch.externalStreamId);
          const dbCategoryId = ch.categoryExternalId
            ? categoryMap.get(ch.categoryExternalId) ?? null
            : null;

          return prisma.liveChannel.upsert({
            where: {
              providerId_externalStreamId: {
                providerId: provider.id,
                externalStreamId: ch.externalStreamId,
              },
            },
            create: {
              providerId: provider.id,
              categoryId: dbCategoryId,
              externalStreamId: ch.externalStreamId,
              channelNumber: ch.channelNumber,
              name: ch.name,
              logoUrl: ch.logoUrl,
              epgChannelId: ch.epgChannelId,
              isAvailable: true,
            },
            update: {
              categoryId: dbCategoryId,
              channelNumber: ch.channelNumber,
              name: ch.name,
              logoUrl: ch.logoUrl,
              epgChannelId: ch.epgChannelId,
              isAvailable: true,
            },
          });
        })
      );
      importedCount += batch.length;
    } catch {
      // Fallback per-item so one bad record causes a partial import rather than aborting all
      for (const ch of batch) {
        try {
          activeStreamIds.add(ch.externalStreamId);
          const dbCategoryId = ch.categoryExternalId
            ? categoryMap.get(ch.categoryExternalId) ?? null
            : null;
          await prisma.liveChannel.upsert({
            where: {
              providerId_externalStreamId: {
                providerId: provider.id,
                externalStreamId: ch.externalStreamId,
              },
            },
            create: {
              providerId: provider.id,
              categoryId: dbCategoryId,
              externalStreamId: ch.externalStreamId,
              channelNumber: ch.channelNumber,
              name: ch.name,
              logoUrl: ch.logoUrl,
              epgChannelId: ch.epgChannelId,
              isAvailable: true,
            },
            update: {
              categoryId: dbCategoryId,
              channelNumber: ch.channelNumber,
              name: ch.name,
              logoUrl: ch.logoUrl,
              epgChannelId: ch.epgChannelId,
              isAvailable: true,
            },
          });
          importedCount += 1;
        } catch {
          partialFailures += 1;
        }
      }
    }

    emit?.({
      phase: "channels",
      imported: importedCount,
      total: streams.length,
      categoriesCount: categoryMap.size,
      message: `Importing ${importedCount} of ${streams.length} channels…`,
    });
  }

  emit?.({
    phase: "cleanup",
    imported: importedCount,
    total: streams.length,
    categoriesCount: categoryMap.size,
    message: "Cleaning up removed channels…",
  });

  const removedChannels = await prisma.liveChannel.deleteMany({
    where: {
      providerId: provider.id,
      externalStreamId: { notIn: Array.from(activeStreamIds) },
    },
  });

  if (externalCatIds.size > 0) {
    await prisma.liveCategory.deleteMany({
      where: {
        providerId: provider.id,
        externalId: { notIn: Array.from(externalCatIds) },
      },
    });
  }

  await prisma.xtreamProvider.update({
    where: { id: provider.id },
    data: {
      lastSyncedAt: syncedAt,
      lastStatus: partialFailures > 0 ? "partial" : "connected",
      lastError:
        partialFailures > 0
          ? `${partialFailures} channel(s) failed during import.`
          : null,
    },
  });

  emit?.({
    phase: "done",
    imported: importedCount,
    total: streams.length,
    categoriesCount: categoryMap.size,
  });

  return {
    categoriesCount: categoryMap.size,
    channelsCount: importedCount,
    removedChannelsCount: removedChannels.count,
    partialFailures,
    syncedAt: syncedAt.toISOString(),
  };
}
