import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/xtream/admin-guard";
import { encryptSecret, XtreamConfigError } from "@/lib/xtream/crypto";
import { normalizeXtreamBaseUrl } from "@/lib/xtream/client";
import { guardXtreamUrl } from "@/lib/xtream/ssrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const saveProviderSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  serverUrl: z.string().trim().min(3).max(512),
  username: z.string().trim().min(1).max(128),
  password: z.string().max(256).optional(),
  allowPrivateNetwork: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-get");
  if (!auth.ok) return auth.response;

  const provider = await prisma.xtreamProvider.findFirst({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      serverUrl: true,
      username: true,
      allowPrivateNetwork: true,
      isActive: true,
      isPublished: true,
      lastSyncedAt: true,
      lastStatus: true,
      lastError: true,
      updatedAt: true,
      categories: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          externalId: true,
          name: true,
          isSelected: true,
          _count: { select: { channels: true } },
        },
      },
      _count: {
        select: {
          categories: true,
          channels: true,
        },
      },
    },
  });

  if (!provider) {
    return NextResponse.json({ provider: null });
  }

  return NextResponse.json({
    provider: {
      id: provider.id,
      name: provider.name,
      serverUrl: provider.serverUrl,
      username: provider.username,
      allowPrivateNetwork: provider.allowPrivateNetwork,
      isActive: provider.isActive,
      isPublished: provider.isPublished,
      lastSyncedAt: provider.lastSyncedAt?.toISOString() ?? null,
      lastStatus: provider.lastStatus,
      lastError: provider.lastError,
      categoriesCount: provider._count.categories,
      channelsCount: provider._count.channels,
      categories: provider.categories.map((c) => ({
        id: c.id,
        externalId: c.externalId,
        name: c.name,
        isSelected: c.isSelected,
        channelCount: c._count.channels,
      })),
      hasPassword: true,
    },
  });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-save");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = saveProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, serverUrl, username, password, allowPrivateNetwork } =
      parsed.data;
    const normalizedUrl = normalizeXtreamBaseUrl(serverUrl);
    guardXtreamUrl(normalizedUrl, {
      allowPrivateNetwork: Boolean(allowPrivateNetwork),
    });

    const existing = await prisma.xtreamProvider.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    if (!existing && (!password || !password.trim())) {
      return NextResponse.json(
        { error: "Password is required when adding a new Xtream provider." },
        { status: 400 }
      );
    }

    const passwordEncrypted =
      password && password.trim()
        ? encryptSecret(password)
        : existing!.passwordEncrypted;

    const saved = existing
      ? await prisma.xtreamProvider.update({
          where: { id: existing.id },
          data: {
            name: name || existing.name,
            serverUrl: normalizedUrl,
            username,
            passwordEncrypted,
            allowPrivateNetwork: Boolean(allowPrivateNetwork),
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            serverUrl: true,
            username: true,
            allowPrivateNetwork: true,
            isActive: true,
            isPublished: true,
            lastSyncedAt: true,
            lastStatus: true,
            lastError: true,
          },
        })
      : await prisma.xtreamProvider.create({
          data: {
            name: name || "Xtream Live TV",
            serverUrl: normalizedUrl,
            username,
            passwordEncrypted,
            allowPrivateNetwork: Boolean(allowPrivateNetwork),
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            serverUrl: true,
            username: true,
            allowPrivateNetwork: true,
            isActive: true,
            isPublished: true,
            lastSyncedAt: true,
            lastStatus: true,
            lastError: true,
          },
        });

    return NextResponse.json({
      provider: {
        ...saved,
        lastSyncedAt: saved.lastSyncedAt?.toISOString() ?? null,
        hasPassword: true,
      },
    });
  } catch (err) {
    if (err instanceof XtreamConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save provider" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi(request, "admin-xtream-delete");
  if (!auth.ok) return auth.response;

  await prisma.xtreamProvider.deleteMany({});
  return NextResponse.json({ ok: true });
}
