"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { LocalImport } from "@/components/local-import"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-context"
import { useCloud } from "@/context/cloud-context"

const PUBLIC = ["/marketing", "/auth", "/s/"]

/** Public pages render as they are. Everything else needs a signed-in person and their data. */
export function ConditionalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (PUBLIC.some((prefix) => pathname.startsWith(prefix))) return <>{children}</>
  return <SignedIn pathname={pathname}>{children}</SignedIn>
}

function SignedIn({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const router = useRouter()
  const { user, isLoading: checking } = useAuth()
  const { isLoading, loadFailed, reload } = useCloud()

  useEffect(() => {
    if (!checking && !user) router.replace(pathname === "/" ? "/marketing" : "/auth/signin")
  }, [checking, user, pathname, router])

  if (user && isLoading && loadFailed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p>Macrum could not load your account. Check your connection.</p>
        <Button onClick={() => void reload()}>Try again</Button>
      </div>
    )
  }
  if (!user || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-blue-600" />
        <span className="sr-only">Loading</span>
      </div>
    )
  }
  return (
    <AppShell>
      <LocalImport />
      {children}
    </AppShell>
  )
}
