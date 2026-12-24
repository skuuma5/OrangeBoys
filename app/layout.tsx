import type { Metadata } from "next"
import { Inter, Big_Shoulders_Display, Instrument_Serif } from "next/font/google"
import "./globals.css"
import { AuthSessionProvider } from "@/components/session-provider"
import { SiteChrome } from "@/components/site-chrome"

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
    <html lang="en" className={`dark ${bigShoulders.variable} ${instrumentSerif.variable}`}>
      <body id="top" className={`${inter.className} bg-black text-white`}>
        <AuthSessionProvider>
          <SiteChrome>{children}</SiteChrome>
        </AuthSessionProvider>
      </body>
    </html>
  )
}
