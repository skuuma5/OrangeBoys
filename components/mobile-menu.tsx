"use client"

import * as React from "react"
import Link from "next/link"
import { X, Home, Film, Tv, Play, Bookmark, User, Settings, LogIn, LogOut } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { signOut, useSession } from "next-auth/react"
import { usePathname } from "next/navigation"

interface MobileMenuProps {
  isOpen: boolean
  onClose: () => void
}

const menuItems = [
  { name: "Home", href: "/", icon: Home },
  { name: "Movies", href: "/movies", icon: Film },
  { name: "TV Series", href: "/series", icon: Tv },
  { name: "Anime", href: "/anime", icon: Play },
  { name: "My List", href: "/watchlist", icon: Bookmark },
]

export function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const { data: session, status } = useSession()
  const pathname = usePathname()

  React.useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 26, stiffness: 220 }}
            className="fixed inset-y-0 right-0 z-[70] flex w-[min(84vw,310px)] flex-col overflow-y-auto border-l border-white/10 bg-zinc-950/95 p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-[-20px_0_50px_rgba(0,0,0,0.7)] backdrop-blur-2xl"
          >
            {/* Header: Logo without round border + Close button */}
            <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
              <Link href="/" onClick={onClose} className="flex items-center">
                <img
                  src="/OrangeBoys-Logo-removebg.png"
                  alt="OrangeBoys"
                  className="h-10 w-auto object-contain"
                />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Main Navigation */}
            <nav className="space-y-1.5">
              {menuItems.map((item) => {
                const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    className={`relative flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                      isActive
                        ? "bg-white/10 text-white font-bold"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary" />
                    )}
                    <item.icon className={`h-5 w-5 ${isActive ? "text-primary" : "text-zinc-400"}`} />
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </nav>

            {/* Profile & Admin Links */}
            <div className="mt-4 border-t border-white/10 pt-4 space-y-1.5">
              <Link
                href="/profile"
                onClick={onClose}
                className="flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold text-zinc-400 transition-all hover:bg-white/5 hover:text-white"
              >
                <User className="h-5 w-5" />
                <span>Profile</span>
              </Link>
              {session?.user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  onClick={onClose}
                  className="flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold text-zinc-400 transition-all hover:bg-white/5 hover:text-white"
                >
                  <Settings className="h-5 w-5" />
                  <span>Admin Panel</span>
                </Link>
              )}
            </div>

            {/* Footer Action */}
            <div className="mt-auto pt-6 border-t border-white/10">
              {status === "authenticated" ? (
                <button
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-3 text-sm font-bold text-red-400 transition-colors hover:bg-red-500/20"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={onClose}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In</span>
                </Link>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
