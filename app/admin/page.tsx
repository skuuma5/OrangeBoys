import Link from "next/link"
import {
  Users,
  Film,
  Tv,
  Radio,
  Bookmark,
  MessageSquare,
  Shield,
  ArrowUpRight,
  Clock,
  Settings,
} from "lucide-react"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export default async function AdminDashboard() {
  const [countsRows, liveProvider, recentHistory, recentUsers] =
    await Promise.all([
      prisma.$queryRaw<
        Array<{
          total_users: number
          admin_users: number
          total_content: number
          total_history: number
          total_watchlist: number
          total_comments: number
          live_channels: number
          live_categories: number
        }>
      >`
        SELECT
          (SELECT COUNT(*)::int FROM "User") AS total_users,
          (SELECT COUNT(*)::int FROM "User" WHERE "role" = 'ADMIN') AS admin_users,
          (SELECT COUNT(*)::int FROM "Content") AS total_content,
          (SELECT COUNT(*)::int FROM "History") AS total_history,
          (SELECT COUNT(*)::int FROM "WatchlistItem") AS total_watchlist,
          (SELECT COUNT(*)::int FROM "Comment") AS total_comments,
          (SELECT COUNT(*)::int FROM "LiveChannel" WHERE "isAvailable" = true) AS live_channels,
          (SELECT COUNT(*)::int FROM "LiveCategory" WHERE "isSelected" = true) AS live_categories
      `,
      prisma.xtreamProvider.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
        select: {
          name: true,
          isPublished: true,
          lastSyncedAt: true,
          lastStatus: true,
        },
      }),
      prisma.history.findMany({
        take: 6,
        orderBy: { updatedAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          content: { select: { title: true, type: true, tmdbId: true } },
        },
      }),
      prisma.user.findMany({
        take: 5,
        orderBy: { id: "desc" },
        select: { id: true, name: true, email: true, role: true },
      }),
    ])

  const counts = countsRows[0] ?? {
    total_users: 0,
    admin_users: 0,
    total_content: 0,
    total_history: 0,
    total_watchlist: 0,
    total_comments: 0,
    live_channels: 0,
    live_categories: 0,
  }

  const totalUsers = counts.total_users
  const adminUsers = counts.admin_users
  const totalContent = counts.total_content
  const totalHistory = counts.total_history
  const totalWatchlist = counts.total_watchlist
  const totalComments = counts.total_comments
  const liveChannelsCount = counts.live_channels
  const liveCategoriesCount = counts.live_categories

  const stats = [
    {
      label: "Users",
      value: totalUsers.toLocaleString(),
      sub: `${adminUsers} ${adminUsers === 1 ? "admin" : "admins"}`,
      icon: Users,
      accent: "text-sky-400 bg-sky-500/10",
    },
    {
      label: "Live TV",
      value: liveChannelsCount.toLocaleString(),
      sub: `${liveCategoriesCount} categories`,
      icon: Radio,
      accent: "text-primary bg-primary/15",
    },
    {
      label: "Watch History",
      value: totalHistory.toLocaleString(),
      sub: `${totalWatchlist.toLocaleString()} in My List`,
      icon: Tv,
      accent: "text-purple-400 bg-purple-500/10",
    },
    {
      label: "Catalog & Comments",
      value: totalContent.toLocaleString(),
      sub: `${totalComments.toLocaleString()} comments`,
      icon: Film,
      accent: "text-emerald-400 bg-emerald-500/10",
    },
  ]

  const liveStatusLabel = !liveProvider
    ? "Not configured"
    : liveProvider.isPublished
      ? "Published"
      : "Draft (unpublished)"

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Live overview of users, Live TV, and viewer activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/live-tv"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white transition hover:opacity-90 sm:text-sm"
          >
            <Radio className="h-4 w-4" />
            Live TV
          </Link>
          <Link
            href="/admin/users"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 px-3.5 text-xs font-medium text-white transition hover:border-white/25 sm:text-sm"
          >
            <Users className="h-4 w-4" />
            Users
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 px-3.5 text-xs font-medium text-white transition hover:border-white/25 sm:text-sm"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </div>
      </div>

      {/* Real Stats Grid (2 cols on mobile, 4 on desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className={`rounded-xl p-2.5 ${stat.accent}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium text-gray-500">
                Live DB
              </span>
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-gray-400">{stat.label}</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 truncate text-xs text-gray-500">{stat.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Watch Activity */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/80 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h2 className="text-base font-bold">Recent Watch Activity</h2>
            </div>
            <span className="text-xs text-gray-500">
              Latest {recentHistory.length}
            </span>
          </div>

          {recentHistory.length > 0 ? (
            <div className="divide-y divide-white/5">
              {recentHistory.map((item) => {
                const href = item.content.tmdbId
                  ? `/${item.content.type}/${item.content.tmdbId}`
                  : null
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-white/5 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-gray-400">
                        {item.content.type === "movie" ? (
                          <Film className="h-4 w-4" />
                        ) : (
                          <Tv className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.content.title}
                        </p>
                        <p className="truncate text-xs text-gray-400">
                          {item.user.name || item.user.email || "User"} ·{" "}
                          {item.season
                            ? `S${item.season}E${item.episode || 1} · `
                            : ""}
                          {item.progress}% watched
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden text-xs text-gray-500 sm:inline">
                        {item.updatedAt.toLocaleDateString()}
                      </span>
                      {href && (
                        <Link
                          href={href}
                          aria-label={`Open ${item.content.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-gray-400 transition hover:border-primary hover:text-primary"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="px-6 py-10 text-center text-sm text-gray-500">
              No watch history recorded yet.
            </div>
          )}
        </section>

        {/* Right Column: Live TV Status + Recent Users */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Live TV Provider</h2>
              <Link
                href="/admin/live-tv"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Configure
              </Link>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">Status</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    liveProvider?.isPublished
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-yellow-500/15 text-yellow-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      liveProvider?.isPublished
                        ? "bg-emerald-400"
                        : "bg-yellow-400"
                    }`}
                  />
                  {liveStatusLabel}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">Channels</span>
                <span className="font-semibold tabular-nums text-white">
                  {liveChannelsCount.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">Last Sync</span>
                <span className="text-xs text-gray-300">
                  {liveProvider?.lastSyncedAt
                    ? liveProvider.lastSyncedAt.toLocaleString()
                    : "Never"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">Saved Watchlist</span>
                <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-white">
                  <Bookmark className="h-3.5 w-3.5 text-primary" />
                  {totalWatchlist.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-400">Comments</span>
                <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-white">
                  <MessageSquare className="h-3.5 w-3.5 text-primary" />
                  {totalComments.toLocaleString()}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-zinc-900/80 p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Recent Users</h2>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-primary hover:underline"
              >
                All ({totalUsers})
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {recentUsers.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {account.name || "User"}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {account.email || "No email"}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      account.role === "ADMIN"
                        ? "bg-primary/15 text-primary"
                        : "bg-white/5 text-gray-400"
                    }`}
                  >
                    {account.role === "ADMIN" && (
                      <Shield className="h-2.5 w-2.5" />
                    )}
                    {account.role}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
