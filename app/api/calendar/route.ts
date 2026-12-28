import { NextResponse } from "next/server"
import { feedUrl } from "@/lib/feed-url"
import { readCalendar } from "@/lib/ics"
import { serverClient } from "@/lib/supabase"

/** Opens one private calendar address for the signed-in person and returns its busy times. Nothing is stored. */
export const runtime = "nodejs"
export const maxDuration = 30
const MAX_BYTES = 10_000_000
const DAY = 86_400_000

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

async function open(start: URL): Promise<string | null> {
  let url: URL | null = start
  for (let hop = 0; hop < 4 && url; hop++) {
    const response: Response = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15_000) })
    if (response.status >= 300 && response.status < 400) {
      const next: string | null = response.headers.get("location")
      url = next ? feedUrl(new URL(next, url).toString()) : null
      continue
    }
    if (!response.ok || !response.body) return null
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.length
      if (size > MAX_BYTES) {
        await reader.cancel()
        return null
      }
      chunks.push(part.value)
    }
    return Buffer.concat(chunks).toString("utf8")
  }
  return null
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "")
  if (!token) return fail("Sign in first.", 401)
  const { data, error } = await serverClient().auth.getUser(token)
  if (error || !data.user) return fail("Sign in again.", 401)

  const body = (await req.json().catch(() => null)) as { url?: unknown } | null
  const url = typeof body?.url === "string" ? feedUrl(body.url) : null
  if (!url) return fail("Use the private calendar address from Google, Outlook or iCloud.", 400)
  try {
    const text = await open(url)
    if (!text) return fail("That calendar did not open. Copy its private address again.", 502)
    const now = Date.now()
    return NextResponse.json({ events: readCalendar(text, new Date(now - 14 * DAY), new Date(now + 200 * DAY)) })
  } catch (problem) {
    // The address is a secret, so it never goes in the log.
    console.error("calendar feed:", problem instanceof Error ? problem.name : "unknown")
    return fail("That address did not return a calendar.", 502)
  }
}
