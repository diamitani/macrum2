import Link from "next/link"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"

export function MarketingHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
      <Link href="/marketing" aria-label="Macrum home">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-2">
        <Link href="/marketing#agents" className="hidden px-3 py-2 hover:underline md:block">
          Agent team
        </Link>
        <Link href="/marketing#pricing" className="hidden px-3 py-2 hover:underline md:block">
          Pricing
        </Link>
        <Link href="/auth/signin" className="px-3 py-2 hover:underline">
          Sign in
        </Link>
        <Button asChild size="sm">
          <Link href="/auth/signup">Start free</Link>
        </Button>
      </nav>
    </header>
  )
}

export function MarketingFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 text-sm sm:px-8">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/marketing/contact" className="hover:underline">
            Contact
          </Link>
          <Link href="/marketing/privacy" className="hover:underline">
            Privacy
          </Link>
          <Link href="/marketing/terms" className="hover:underline">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  )
}
