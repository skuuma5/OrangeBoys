"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { AuthFooter } from "@/components/auth-footer"
import { BackToTop } from "@/components/back-to-top"

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/")
  const isYouTubeShorts = pathname === "/provider/192"
  const isAuth = pathname === "/login" || pathname === "/signup" || pathname === "/forgot-password" || pathname === "/reset-password"

  if (isAdmin) {
    return <main className="min-h-screen">{children}</main>
  }

  if (isYouTubeShorts) {
    return (
      <>
        <div className="hidden md:block"><Navbar /></div>
        <main className="min-h-screen">{children}</main>
      </>
    )
  }

  if (isAuth) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen">{children}</main>
        <AuthFooter />
        <BackToTop />
      </>
    )
  }

  const isSearch = pathname === "/search"

  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      {isSearch ? <AuthFooter /> : <Footer />}
      <BackToTop />
    </>
  )
}
