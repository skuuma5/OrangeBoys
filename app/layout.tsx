import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { AuthSessionProvider } from "@/components/session-provider"
import { SiteChrome } from "@/components/site-chrome"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "OrangeBoys",
  description: "Watch your favorite movies, series, and anime on OrangeBoys. A premium cinematic streaming experience.",
  icons: {
    icon: "/OrangeBoys-Logo-removebg.png",
    shortcut: "/OrangeBoys-Logo-removebg.png",
    apple: "/OrangeBoys-Logo-removebg.png",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body id="top" className={`${inter.className} bg-black text-white`}>
        <AuthSessionProvider>
          <SiteChrome>{children}</SiteChrome>
        </AuthSessionProvider>
      </body>
    </html>
  )
}
