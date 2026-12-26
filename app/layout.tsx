import type { Metadata, Viewport } from "next"
import { Inter, Big_Shoulders_Display, Instrument_Serif } from "next/font/google"
import "./globals.css"
import { AuthSessionProvider } from "@/components/session-provider"
import { SiteChrome } from "@/components/site-chrome"
import { PwaInstallPrompt } from "@/components/pwa-install-prompt"
import { PwaSplash } from "@/components/pwa-splash"

const inter = Inter({ subsets: ["latin"] })
const bigShoulders = Big_Shoulders_Display({
  subsets: ["latin"],
  weight: ["800", "900"],
  variable: "--font-ticket-display",
})
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-ticket-serif",
})

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export const metadata: Metadata = {
  title: "OrangeBoys",
  applicationName: "OrangeBoys",
  description: "Watch your favorite movies, series, and anime on OrangeBoys. A premium cinematic streaming experience.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OrangeBoys",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/OrangeBoys-Logo-removebg.png", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/OrangeBoys-Logo-removebg.png",
    apple: "/icons/apple-touch-icon.png",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`dark ${bigShoulders.variable} ${instrumentSerif.variable}`}>
      <body id="top" className={`${inter.className} bg-black text-white`}>
        <AuthSessionProvider>
          <PwaSplash />
          <SiteChrome>{children}</SiteChrome>
          <PwaInstallPrompt />
        </AuthSessionProvider>
      </body>
    </html>
  )
}
