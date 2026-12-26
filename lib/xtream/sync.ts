import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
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

  const rawStreams = selectedSet
    ? allStreams.filter(
        (s) => s.categoryExternalId && selectedSet.has(s.categoryExternalId)
      )
    : allStreams;

  // Deduplicate by externalId / externalStreamId so bulk ON CONFLICT never hits duplicate-row error (21000)
  const uniqueCategoriesMap = new Map<string, (typeof categories)[number]>();
  for (const cat of categories) {
    uniqueCategoriesMap.set(cat.externalId, cat);
  }
  const uniqueCategories = Array.from(uniqueCategoriesMap.values());

  const uniqueStreamsMap = new Map<string, (typeof rawStreams)[number]>();
  for (const s of rawStreams) {
    uniqueStreamsMap.set(s.externalStreamId, s);
  }
  const streams = Array.from(uniqueStreamsMap.values());

  const syncedAt = new Date();
  const categoryMap = new Map<string, string>();

  emit?.({
    phase: "categories",
    imported: 0,
    total: streams.length,
    categoriesCount: selectedSet ? selectedSet.size : uniqueCategories.length,
    message: "Saving categories…",
  });

  const CAT_BATCH_SIZE = 500;
  for (let i = 0; i < uniqueCategories.length; i += CAT_BATCH_SIZE) {
    const batch = uniqueCategories.slice(i, i + CAT_BATCH_SIZE);
    const values = batch.map((cat, offset) => {
      const sortOrder = i + offset;
      const isSelected = selectedSet ? selectedSet.has(cat.externalId) : true;
      return Prisma.sql`(${crypto.randomUUID()}, ${provider.id}, ${cat.externalId}, ${cat.name}, ${sortOrder}, ${isSelected}, ${syncedAt}, ${syncedAt})`;
    });

    await prisma.$executeRaw`
      INSERT INTO "LiveCategory" ("id", "providerId", "externalId", "name", "sortOrder", "isSelected", "createdAt", "updatedAt")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("providerId", "externalId") DO UPDATE SET
        "name" = EXCLUDED."name",
        "sortOrder" = EXCLUDED."sortOrder",
        "isSelected" = EXCLUDED."isSelected",
        "updatedAt" = EXCLUDED."updatedAt"
    `;
  }

  const savedCategories = await prisma.liveCategory.findMany({
    where: { providerId: provider.id, isSelected: true },
    select: { id: true, externalId: true },
  });
  for (const saved of savedCategories) {
    categoryMap.set(saved.externalId, saved.id);
  }

  const BATCH_SIZE = 500;
  let importedCount = 0;
  let partialFailures = 0;

  for (let i = 0; i < streams.length; i += BATCH_SIZE) {
    const batch = streams.slice(i, i + BATCH_SIZE);
    try {
      const values = batch.map((ch) => {
        const dbCategoryId = ch.categoryExternalId
          ? categoryMap.get(ch.categoryExternalId) ?? null
          : null;
        return Prisma.sql`(${crypto.randomUUID()}, ${provider.id}, ${dbCategoryId}, ${ch.externalStreamId}, ${ch.channelNumber}, ${ch.name}, ${ch.logoUrl}, ${ch.epgChannelId}, true, ${syncedAt}, ${syncedAt})`;
      });

      await prisma.$executeRaw`
        INSERT INTO "LiveChannel" ("id", "providerId", "categoryId", "externalStreamId", "channelNumber", "name", "logoUrl", "epgChannelId", "isAvailable", "createdAt", "updatedAt")
        VALUES ${Prisma.join(values)}
        ON CONFLICT ("providerId", "externalStreamId") DO UPDATE SET
          "categoryId" = EXCLUDED."categoryId",
          "channelNumber" = EXCLUDED."channelNumber",
          "name" = EXCLUDED."name",
          "logoUrl" = EXCLUDED."logoUrl",
          "epgChannelId" = EXCLUDED."epgChannelId",
          "isAvailable" = true,
          "updatedAt" = EXCLUDED."updatedAt"
      `;
      importedCount += batch.length;
    } catch {
      // Fallback per-item so one bad record causes a partial import rather than aborting all
      for (const ch of batch) {
        try {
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
              updatedAt: syncedAt,
            },
            update: {
              categoryId: dbCategoryId,
              channelNumber: ch.channelNumber,
              name: ch.name,
              logoUrl: ch.logoUrl,
              epgChannelId: ch.epgChannelId,
              isAvailable: true,
              updatedAt: syncedAt,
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
      updatedAt: { lt: syncedAt },
    },
  });

  if (categories.length > 0) {
    await prisma.liveCategory.deleteMany({
      where: {
        providerId: provider.id,
        updatedAt: { lt: syncedAt },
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
