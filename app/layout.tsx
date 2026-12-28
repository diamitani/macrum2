import type React from "react"
import type { Metadata, Viewport } from "next"
import { Schibsted_Grotesk } from "next/font/google"
import "./globals.css"
import { ConditionalLayout } from "@/components/conditional-layout"
import { Providers } from "./providers"

const font = Schibsted_Grotesk({ subsets: ["latin"] })

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
}

export const metadata: Metadata = {
  metadataBase: new URL("https://macrum.vercel.app"),
  title: { default: "Macrum", template: "%s | Macrum" },
  description: "Projects, tasks and AI agents for the companies you own and the clients you work for.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={font.className}>
        <Providers>
          <ConditionalLayout>
            {children}
          </ConditionalLayout>
        </Providers>
      </body>
    </html>
  )
}
