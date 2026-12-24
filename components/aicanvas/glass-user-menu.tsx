"use client"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Film, LogIn, Shield, User as UserIcon } from "lucide-react"
import { User } from "@/components/icons/user"
import { Gear } from "@/components/icons/gear"
import { LogOut } from "@/components/icons/log-out"

const glassPanel = {
  background: "rgba(255, 255, 255, 0.08)",
  border: "1px solid rgba(255, 255, 255, 0.1)",
  boxShadow:
    "0 8px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 0 rgba(255,255,255,0), 0 0 0 rgba(255,255,255,0)",
}

const glassPanelBlur = {
  backdropFilter: "blur(24px) saturate(1.8)",
  WebkitBackdropFilter: "blur(24px) saturate(1.8)",
}

const ACTIVE_GLOW =
  "0 8px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1.5px rgba(255, 255, 255, 0.4), 0 0 20px rgba(255, 255, 255, 0.08)"

function MenuItem({
  icon: Icon,
  label,
  color,
  index,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number | string; style?: React.CSSProperties; className?: string }>
  label: string
  color: string
  index: number
  onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, delay: 0.06 + index * 0.04 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 sm:gap-2.5 sm:px-3 sm:py-2.5"
      style={{ minHeight: 38, background: "transparent" }}
    >
      <motion.button
        type="button"
        onClick={onClick}
        animate={{
          x: hovered ? 3 : 0,
          scale: hovered ? 1.08 : 1,
        }}
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5"
        style={{ background: "transparent", transformOrigin: "left center" }}
      >
        <div
          className="flex shrink-0 items-center justify-center rounded-xl"
          style={{
            width: 32,
            height: 32,
            background: `${color}18`,
            border: `1px solid ${color}22`,
          }}
        >
          <Icon size={16} style={{ color }} />
        </div>
        <span
          className="text-sm font-medium"
          style={{
            color: hovered ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.70)",
            transition: "color 0.15s",
          }}
        >
          {label}
        </span>
      </motion.button>
    </motion.div>
  )
}

function LogOutItem({
  index,
  onClick,
}: {
  index: number
  onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, delay: 0.06 + index * 0.04 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 sm:gap-2.5 sm:px-3 sm:py-2.5"
      style={{ minHeight: 38, background: "transparent" }}
    >
      <motion.button
        type="button"
        onClick={onClick}
        animate={{
          x: hovered ? 3 : 0,
          scale: hovered ? 1.08 : 1,
        }}
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5"
        style={{ background: "transparent", transformOrigin: "left center" }}
      >
        <div
          className="flex shrink-0 items-center justify-center rounded-xl"
          style={{
            width: 32,
            height: 32,
            background: "#FF5A5A18",
            border: "1px solid #FF5A5A22",
          }}
        >
          <LogOut size={16} style={{ color: "#FF5A5A" }} />
        </div>
        <span
          className="text-sm font-medium"
          style={{
            color: hovered ? "rgba(255,90,90,0.95)" : "rgba(255,90,90,0.70)",
            transition: "color 0.15s",
          }}
        >
          Log Out
        </span>
      </motion.button>
    </motion.div>
  )
}

export default function GlassUserMenu() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const isAuthenticated = status === "authenticated" && Boolean(session?.user)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    document.addEventListener("touchstart", handler)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", handler)
      document.removeEventListener("touchstart", handler)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const navigate = (href: string) => {
    setOpen(false)
    router.push(href)
  }

  let itemIndex = 0

  return (
    <div ref={ref} className="relative flex items-center">
      <motion.button
        type="button"
        aria-label="User menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        animate={{ boxShadow: open ? ACTIVE_GLOW : glassPanel.boxShadow }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        className="relative isolate flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full sm:h-11 sm:w-11"
        style={{
          background: glassPanel.background,
          border: glassPanel.border,
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 z-[-1] rounded-full"
          style={glassPanelBlur}
        />
        {isAuthenticated && session?.user?.image ? (
          <img
            src={session.user.image}
            alt={session.user.name || "Profile"}
            className="h-full w-full object-cover"
          />
        ) : (
          <UserIcon className="h-5 w-5 text-white" />
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.95, y: -8, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(200px,calc(100vw-32px))] rounded-2xl p-1.5 sm:w-[min(240px,calc(100vw-32px))] sm:p-2"
            style={{
              ...glassPanel,
              ...glassPanelBlur,
              transformOrigin: "top right",
            }}
          >
            <div
              className="pointer-events-none absolute bottom-6 left-0 top-6 w-[1px]"
              style={{
                background:
                  "linear-gradient(180deg, transparent, rgba(255,255,255,0.18), transparent)",
              }}
            />

            {isAuthenticated ? (
              <>
                {session?.user?.name && (
                  <div className="mb-1 border-b border-white/10 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-white">
                      {session.user.name}
                    </p>
                    {session.user.email && (
                      <p className="truncate text-[11px] text-white/50">
                        {session.user.email}
                      </p>
                    )}
                  </div>
                )}

                <MenuItem
                  icon={User}
                  label="Profile"
                  color="#3A86FF"
                  index={itemIndex++}
                  onClick={() => navigate("/profile")}
                />
                <MenuItem
                  icon={Gear}
                  label="Settings"
                  color="#B388FF"
                  index={itemIndex++}
                  onClick={() => navigate("/profile#settings")}
                />
                <MenuItem
                  icon={Film}
                  label="Shorts"
                  color="#E87A3B"
                  index={itemIndex++}
                  onClick={() => navigate("/provider/192?name=YouTube")}
                />
                {session?.user?.role === "ADMIN" && (
                  <MenuItem
                    icon={Shield}
                    label="Admin Panel"
                    color="#E87A3B"
                    index={itemIndex++}
                    onClick={() => navigate("/admin")}
                  />
                )}

                <div
                  className="mx-2 my-1.5 h-[1px]"
                  style={{ background: "rgba(255,255,255,0.07)" }}
                />

                <LogOutItem
                  index={itemIndex}
                  onClick={() => {
                    setOpen(false)
                    void signOut({ callbackUrl: "/login" })
                  }}
                />
              </>
            ) : (
              <>
                <MenuItem
                  icon={LogIn}
                  label="Log In"
                  color="#3A86FF"
                  index={itemIndex++}
                  onClick={() => navigate("/login")}
                />
                <MenuItem
                  icon={Film}
                  label="Shorts"
                  color="#E87A3B"
                  index={itemIndex++}
                  onClick={() => navigate("/provider/192?name=YouTube")}
                />
                {session?.user?.role === "ADMIN" && (
                  <MenuItem
                    icon={Shield}
                    label="Admin Panel"
                    color="#E87A3B"
                    index={itemIndex++}
                    onClick={() => navigate("/admin")}
                  />
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
