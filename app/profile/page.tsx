"use client"

import {
  Bookmark,
  Check,
  Clock,
  ImageIcon,
  LogOut,
  Shield,
  User,
} from "lucide-react"
import { signOut, useSession } from "next-auth/react"
import { useEffect, useState } from "react"
import Link from "next/link"
import type { ProfileAvatarOption } from "@/app/api/profile/avatars/route"
import { ProfilePageSkeleton, Skeleton } from "@/components/ui/skeleton"

type ProfileTab = "account" | "avatar" | "security"

export default function ProfilePage() {
  const { data: session, status, update } = useSession()
  const [tab, setTab] = useState<ProfileTab>("account")

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState("")

  const [avatars, setAvatars] = useState<ProfileAvatarOption[]>([])
  const [loadingAvatars, setLoadingAvatars] = useState(false)
  const [selectedAvatar, setSelectedAvatar] = useState<string>("")
  const [savedAvatar, setSavedAvatar] = useState<string>("")
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState("")

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#settings") {
      setTab("security")
    }
  }, [])

  useEffect(() => {
    if (session?.user) {
      setName(session.user.name || "")
      setEmail(session.user.email || "")
      const img = session.user.image || ""
      setSavedAvatar(img)
      setSelectedAvatar(img)
    }
  }, [session])

  useEffect(() => {
    if (status !== "authenticated") return
    setLoadingAvatars(true)
    fetch("/api/profile/avatars")
      .then((res) => (res.ok ? res.json() : { avatars: [] }))
      .then((data) => {
        if (Array.isArray(data.avatars)) setAvatars(data.avatars)
      })
      .catch(() => {})
      .finally(() => setLoadingAvatars(false))
  }, [status])

  async function saveProfile() {
    setSavingProfile(true)
    setProfileMsg("")
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      })
      const data = await response.json()
      if (!response.ok) {
        setProfileMsg(data.error || "Could not save changes")
      } else {
        await update()
        setEditing(false)
        setProfileMsg("Profile updated successfully")
      }
    } catch {
      setProfileMsg("Could not save changes")
    } finally {
      setSavingProfile(false)
    }
  }

  async function saveAvatarSelection() {
    if (!selectedAvatar) return
    setSavingAvatar(true)
    setAvatarMsg("")
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: selectedAvatar }),
      })
      const data = await response.json()
      if (!response.ok) {
        setAvatarMsg(data.error || "Could not save avatar")
      } else {
        setSavedAvatar(data.image || selectedAvatar)
        await update()
        setAvatarMsg("Avatar saved to your account")
      }
    } catch {
      setAvatarMsg("Could not save avatar")
    } finally {
      setSavingAvatar(false)
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault()
    setSavingPassword(true)
    setPasswordMsg("")
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        setPasswordMsg(data.error || "Could not update password")
      } else {
        setCurrentPassword("")
        setNewPassword("")
        setPasswordMsg("Password updated successfully")
      }
    } catch {
      setPasswordMsg("Could not update password")
    } finally {
      setSavingPassword(false)
    }
  }

  if (status === "loading") {
    return <ProfilePageSkeleton />
  }

  if (status === "unauthenticated") {
    if (typeof window !== "undefined") window.location.href = "/login"
    return null
  }

  const displayAvatar = selectedAvatar || savedAvatar

  return (
    <div id="settings" className="container mx-auto max-w-5xl px-4 pb-24 pt-28 md:px-8 md:pt-32">
      <div className="flex flex-col gap-10 md:flex-row">
        {/* Sidebar */}
        <aside className="w-full space-y-2 md:w-64 md:shrink-0">
          <button
            type="button"
            onClick={() => setTab("account")}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
              tab === "account"
                ? "bg-primary text-white shadow-lg"
                : "text-gray-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <User className="h-4 w-4" />
            <span>Account Details</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("avatar")}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
              tab === "avatar"
                ? "bg-primary text-white shadow-lg"
                : "text-gray-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span>Choose Avatar</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("security")}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
              tab === "security"
                ? "bg-primary text-white shadow-lg"
                : "text-gray-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Shield className="h-4 w-4" />
            <span>Security</span>
          </button>

          <Link
            href="/history"
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-gray-400 transition-all hover:bg-white/5 hover:text-white"
          >
            <Clock className="h-4 w-4" />
            <span>Watch History</span>
          </Link>

          <Link
            href="/watchlist"
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-gray-400 transition-all hover:bg-white/5 hover:text-white"
          >
            <Bookmark className="h-4 w-4" />
            <span>My List</span>
          </Link>

          <div className="mt-4 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-red-400 transition-all hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-8">
          {/* Profile Header */}
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-8">
            <div className="flex items-center gap-5">
              <div className="h-20 w-20 shrink-0 rounded-full bg-gradient-to-tr from-primary to-orange-400 p-1 sm:h-24 sm:w-24">
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-zinc-900">
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={session?.user?.name || "Profile avatar"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-10 w-10 text-primary" />
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {session?.user?.name || "OrangeBoys User"}
                </h1>
                <p className="truncate text-sm text-gray-400">
                  {session?.user?.email}
                </p>
              </div>
            </div>

            {tab !== "avatar" && (
              <button
                type="button"
                onClick={() => setTab("avatar")}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:border-primary/60 hover:bg-white/10"
              >
                Change Avatar
              </button>
            )}
          </div>

          {tab === "account" && (
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-white">Personal Information</h2>
              <div className="grid gap-4">
                {editing ? (
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">
                      Username / Full Name
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 text-sm font-medium normal-case text-white outline-none focus:border-primary"
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">
                      Email Address
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 text-sm font-medium normal-case text-white outline-none focus:border-primary"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false)
                          setName(session?.user?.name || "")
                          setEmail(session?.user?.email || "")
                        }}
                        className="rounded-lg px-4 py-2 text-sm font-bold text-gray-300 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveProfile}
                        disabled={savingProfile}
                        className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
                      >
                        {savingProfile ? "Saving…" : "Save Changes"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <InfoCard
                      label="Username / Full Name"
                      value={session?.user?.name || "OrangeBoys User"}
                      onEdit={() => setEditing(true)}
                    />
                    <InfoCard
                      label="Email Address"
                      value={session?.user?.email || ""}
                      onEdit={() => setEditing(true)}
                    />
                  </>
                )}
                {profileMsg && (
                  <p
                    className={`text-sm ${
                      profileMsg.includes("successfully")
                        ? "text-green-400"
                        : "text-red-400"
                    }`}
                  >
                    {profileMsg}
                  </p>
                )}
              </div>
            </section>
          )}

          {tab === "avatar" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Choose Your Profile Avatar
                  </h2>
                  <p className="text-xs text-gray-400">
                    Select a TMDB movie, series, or anime image and save it to your account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={saveAvatarSelection}
                  disabled={savingAvatar || !selectedAvatar || selectedAvatar === savedAvatar}
                  className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingAvatar ? "Saving…" : "Save Avatar"}
                </button>
              </div>

              {avatarMsg && (
                <p
                  className={`text-sm ${
                    avatarMsg.includes("saved") ? "text-green-400" : "text-red-400"
                  }`}
                >
                  {avatarMsg}
                </p>
              )}

              {loadingAvatars ? (
                <div
                  aria-busy="true"
                  aria-label="Loading avatars"
                  className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6"
                >
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <Skeleton
                      key={idx}
                      className="aspect-square w-full rounded-2xl"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {avatars.map((avatar) => {
                    const isSelected = selectedAvatar === avatar.url
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => {
                          setSelectedAvatar(avatar.url)
                          setAvatarMsg("")
                        }}
                        title={`${avatar.label} (${avatar.category})`}
                        className={`group relative aspect-square overflow-hidden rounded-2xl border-2 transition-all ${
                          isSelected
                            ? "scale-[1.03] border-primary shadow-[0_0_20px_rgba(255,106,0,0.45)]"
                            : "border-white/10 hover:border-white/40"
                        }`}
                      >
                        <img
                          src={avatar.url}
                          alt={avatar.label}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2 text-left">
                          <span className="block truncate text-[10px] font-semibold text-white">
                            {avatar.label}
                          </span>
                        </div>
                        {isSelected && (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow-md">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {tab === "security" && (
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-white">Change Password</h2>
              <form
                onSubmit={handlePasswordChange}
                className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-5"
              >
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">
                  Current Password
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 text-sm normal-case text-white outline-none focus:border-primary"
                  />
                </label>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">
                  New Password
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 text-sm normal-case text-white outline-none focus:border-primary"
                  />
                </label>
                <div className="flex items-center justify-between gap-4">
                  {passwordMsg ? (
                    <p
                      className={`text-sm ${
                        passwordMsg.includes("successfully")
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      {passwordMsg}
                    </p>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {savingPassword ? "Updating…" : "Update Password"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoCard({
  label,
  value,
  onEdit,
}: {
  label: string
  value: string
  onEdit?: () => void
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
      <div className="min-w-0 pr-4">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
          {label}
        </p>
        <p className="truncate font-medium text-white">{value}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 text-xs font-bold text-primary hover:underline"
      >
        Edit
      </button>
    </div>
  )
}
