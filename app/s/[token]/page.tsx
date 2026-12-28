import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { StatusPageView } from "@/components/status-page-view"
import type { StatusSnapshot } from "@/lib/status-page"
import { serverClient } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Project status",
  description: "A project status page shared privately with you.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function StatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(token)) notFound()
  const { data, error } = await serverClient({ "x-macrum-share": token })
    .from("macrum_shares")
    .select("snapshot, published_at")
    .maybeSingle()
  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-5 text-center">
        <h1 className="text-2xl font-semibold">This status page could not load</h1>
        <p className="max-w-md text-muted-foreground">Try the link again in a minute, or ask for a new one.</p>
        <Link href="/marketing" className="underline">
          Go to Macrum
        </Link>
      </div>
    )
  }
  if (!data) notFound()

  return (
    <div className="flex min-h-screen flex-col bg-background px-5 py-12 sm:py-20">
      <main className="flex-1">
        <StatusPageView snapshot={data.snapshot as StatusSnapshot} publishedAt={data.published_at} />
      </main>
      <footer className="mx-auto mt-12 w-full max-w-2xl text-sm text-muted-foreground">
        Shared with{" "}
        <Link href="/marketing" className="underline">
          Macrum
        </Link>
      </footer>
    </div>
  )
}
