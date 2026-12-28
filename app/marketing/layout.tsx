import type { Metadata } from "next"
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
    </div>
  )
}
