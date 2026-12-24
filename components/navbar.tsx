"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Search, Settings, Shield } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { useSession } from "next-auth/react"
import { getSafeBackFallback } from "@/lib/navigation"
import GlassUserMenu from "@/components/aicanvas/glass-user-menu"

// ── icons for mobile tab bar ──────────────────────────────────────────────────
import { House } from "@/components/icons/house"
import { Film, Tv, Bookmark, Play, Radio } from "lucide-react"

const navItems = [
  { name: "Home",    href: "/",         match: (p: string) => p === "/" },
  { name: "Movies",  href: "/movies",   match: (p: string) => p.startsWith("/movies") || p.startsWith("/movie/") },
  { name: "Shows",   href: "/series",   match: (p: string) => p.startsWith("/series") },
  { name: "Anime",   href: "/anime",    match: (p: string) => p.startsWith("/anime") },
  { name: "Live TV", href: "/live-tv",  match: (p: string) => p.startsWith("/live-tv") },
  { name: "My List", href: "/watchlist",match: (p: string) => p.startsWith("/watchlist") },
]

// icons for each tab (mobile bottom bar)
const tabIcons = [
  (props: React.SVGProps<SVGSVGElement>) => <House size={20} {...(props as any)} />,
  (props: React.SVGProps<SVGSVGElement>) => <Film   className="h-5 w-5" {...props} />,
  (props: React.SVGProps<SVGSVGElement>) => <Tv     className="h-5 w-5" {...props} />,
  (props: React.SVGProps<SVGSVGElement>) => <Play   className="h-5 w-5" {...props} />,
  (props: React.SVGProps<SVGSVGElement>) => <Radio  className="h-5 w-5" {...props} />,
  (props: React.SVGProps<SVGSVGElement>) => <Bookmark className="h-5 w-5" {...props} />,
]

// accent colours — OrangeBoys orange for active tab
const tabColors = ["#E87A3B", "#E87A3B", "#E87A3B", "#E87A3B", "#E87A3B", "#E87A3B"]

export function Navbar() {
  const pathname = usePathname()
  const router   = useRouter()
  const { data: session } = useSession()
  const showBackButton = pathname !== "/"

  const handleBack = () => {
    const canGoBack =
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      (!document.referrer || document.referrer.startsWith(window.location.origin))
    if (canGoBack) { router.back(); return }
    router.push(getSafeBackFallback(pathname))
  }

  return (
    <>
      {/* ── Desktop / top nav ─────────────────────────────────────────────── */}
      <nav className="fixed top-0 z-50 w-full bg-transparent py-5 transition-all duration-500">
        <div className="mx-auto flex h-12 w-full items-center justify-between px-4 sm:px-6 lg:px-10">

          {/* Left: back + logo */}
          <div className="flex shrink-0 items-center gap-2">
            {showBackButton && (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="flex items-center justify-center bg-transparent p-1 text-white/90 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <Link href="/" aria-label="OrangeBoys home" className="group flex shrink-0 items-center">
              <img
                src="/OrangeBoys-Logo-removebg.png"
                alt="OrangeBoys"
                className="h-12 w-12 object-cover transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-12"
              />
            </Link>
          </div>

          {/* Centre: desktop pill nav (hidden on mobile) */}
          <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/35 p-1.5 backdrop-blur-xl md:flex">
            {navItems.map((item) => {
              const isActive = item.match(pathname)
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "relative rounded-full px-4 py-2 text-sm font-semibold transition-colors lg:px-5",
                    isActive ? "text-black" : "text-white/75 hover:bg-white/10 hover:text-white"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full bg-white shadow-lg"
                    />
                  )}
                  <span className="relative z-10">{item.name}</span>
                </Link>
              )
            })}
          </div>

          {/* Right side — desktop icons */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Admin shield (desktop only) */}
            {session?.user?.role === "ADMIN" && (
              <Link
                href="/admin"
                aria-label="Admin panel"
                className="hidden h-11 w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-white/10 md:flex"
              >
                <Shield className="h-5 w-5" />
              </Link>
            )}
            {/* Desktop search */}
            <Link
              href="/search"
              aria-label="Search"
              className="hidden h-11 w-11 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white md:flex"
            >
              <Search className="h-5 w-5" />
            </Link>
            {/* Desktop settings */}
            <Link
              href="/profile"
              aria-label="Settings"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white md:flex md:h-11 md:w-11"
            >
              <Settings className="h-5 w-5" />
            </Link>

            {/* Mobile: Search LEFT of avatar */}
            <Link
              href="/search"
              aria-label="Search"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 md:hidden"
            >
              <Search className="h-5 w-5" />
            </Link>

            {/* Avatar / GlassUserMenu — rightmost on both mobile and desktop */}
            <GlassUserMenu />
          </div>
        </div>
      </nav>

      {/* ── Mobile bottom Glass Tab Bar ───────────────────────────────────── */}
      {/* No entry animation so it doesn't jiggle on route change */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 md:hidden"
      >
        <div
          className="relative isolate flex items-center justify-around rounded-full px-3 py-2"
          style={{
            width: "min(380px, calc(100vw - 24px))",
            background: "rgba(255, 255, 255, 0.07)",
            border: "1px solid rgba(255, 255, 255, 0.11)",
            boxShadow: "0 4px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.07)",
          }}
        >
          {/* Backdrop blur layer */}
          <div
            className="pointer-events-none absolute inset-0 z-[-1] rounded-full"
            style={{ backdropFilter: "blur(24px) saturate(1.8)", WebkitBackdropFilter: "blur(24px) saturate(1.8)" }}
          />

          {navItems.map((item, i) => {
            const isActive = item.match(pathname)
            const Icon     = tabIcons[i]
            const color    = tabColors[i]
            const isFirst  = i === 0
            const isLast   = i === navItems.length - 1

            return (
              <Link
                key={item.name}
                href={item.href}
                aria-label={item.name}
                className="relative flex flex-col items-center gap-[3px] px-2.5 py-1"
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-tab-active"
                    className={`absolute -inset-y-1 rounded-full ${
                      isFirst  ? "-left-4 -right-2.5" :
                      isLast   ? "-left-2.5 -right-4" :
                                 "-inset-x-2.5"
                    }`}
                    style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.08)" }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  />
                )}

                <div
                  className="relative z-10 flex flex-col items-center gap-px"
                  style={{
                    transform: isFirst ? "translateX(-3px)" : isLast ? "translateX(3px)" : undefined,
                  }}
                >
                  <motion.div
                    animate={{ scale: isActive ? 1.15 : 1, y: isActive ? -1 : 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  >
                    <Icon
                      style={{
                        color: isActive ? color : "rgba(255,255,255,0.32)",
                        transition: "color 0.2s ease",
                      }}
                    />
                  </motion.div>
                  <span
                    className="text-[9px] font-medium"
                    style={{
                      color: isActive ? color : "rgba(255,255,255,0.32)",
                      transition: "color 0.2s ease",
                    }}
                  >
                    {item.name}
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
