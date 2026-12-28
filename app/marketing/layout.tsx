import type { Metadata } from "next"
import Script from "next/script"
import { MarketingFooter, MarketingHeader } from "@/components/marketing/chrome"

export const metadata: Metadata = {
  title: { default: "Macrum: your companies and your clients on one list", template: "%s | Macrum" },
}

/** Public pages are always light, whatever theme the app is set to. */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-slate-950">
      <MarketingHeader />
      <main>{children}</main>
      <MarketingFooter />
      {/* Analytics loads here and not in the root layout: status page addresses (/s/...) are secret. */}
      <Script src="https://www.googletagmanager.com/gtag/js?id=G-8YWZKXFX1H" strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-8YWZKXFX1H');`}</Script>
    </div>
  )
}
