import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchAndRankChannels } from "@/lib/xtream/channel-search";
import { getCachedEpgIfFresh } from "@/lib/xtream/epg-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get("categoryId")?.trim() || "";
  const search = searchParams.get("search")?.trim() || "";
  const limit = Math.min(5000, Math.max(1, Number(searchParams.get("limit") || 5000)));
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const skip = (page - 1) * limit;

  const provider = await prisma.xtreamProvider.findFirst({
    where: { isActive: true, isPublished: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true, lastSyncedAt: true },
  });

  if (!provider) {
    return NextResponse.json({
      hasProvider: false,
      categories: [],
      channels: [],
      total: 0,
      page,
      hasMore: false,
    });
  }

  const baseWhere = {
    providerId: provider.id,
    isAvailable: true,
    ...(categoryId && categoryId !== "all" ? { categoryId } : {}),
  };

  const categoriesPromise = prisma.liveCategory.findMany({
    where: {
      providerId: provider.id,
      isSelected: true,
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      _count: { select: { channels: true } },
    },
  });

  if (search) {
    const [categories, allPool] = await Promise.all([
      categoriesPromise,
      prisma.liveChannel.findMany({
        where: baseWhere,
        orderBy: [{ channelNumber: "asc" }, { name: "asc" }],
        select: {
          id: true,
          channelNumber: true,
          name: true,
          logoUrl: true,
          isAvailable: true,
          category: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
    ]);

    const { results: ranked, total } = searchAndRankChannels(allPool, search, {
      limit: skip + limit,
      getExtraText: (ch) => {
        const epg = getCachedEpgIfFresh(ch.id);
        const catName = ch.category?.name ?? "";
        if (!epg) return catName || undefined;
        return [
          catName,
          epg.current?.title ?? "",
          ...epg.upcoming.map((p) => p.title),
          ...epg.slots.map((p) => p.title),
        ]
          .filter(Boolean)
          .join(" ");
      },
    });

    const paged = ranked.slice(skip, skip + limit);

    return NextResponse.json({
      hasProvider: true,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        channelCount: c._count.channels,
      })),
      channels: paged.map((ch, idx) => ({
        id: ch.id,
        channelNumber: ch.channelNumber ?? skip + idx + 1,
        name: ch.name,
        logoUrl: ch.logoUrl,
        isAvailable: ch.isAvailable,
        categoryId: ch.category?.id ?? null,
        categoryName: ch.category?.name ?? null,
      })),
      total,
      page,
      hasMore: skip + paged.length < total,
    });
  }

  const [categories, total, channels] = await Promise.all([
    categoriesPromise,
    prisma.liveChannel.count({ where: baseWhere }),
    prisma.liveChannel.findMany({
      where: baseWhere,
      orderBy: [{ channelNumber: "asc" }, { name: "asc" }],
      skip,
      take: limit,
      select: {
        id: true,
        channelNumber: true,
        name: true,
        logoUrl: true,
        isAvailable: true,
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    hasProvider: true,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      channelCount: c._count.channels,
    })),
    channels: channels.map((ch, idx) => ({
      id: ch.id,
      channelNumber: ch.channelNumber ?? skip + idx + 1,
      name: ch.name,
      logoUrl: ch.logoUrl,
      isAvailable: ch.isAvailable,
      categoryId: ch.category?.id ?? null,
      categoryName: ch.category?.name ?? null,
    })),
    total,
    page,
    hasMore: skip + channels.length < total,
  });
}
