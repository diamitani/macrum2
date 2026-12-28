import { NextResponse } from "next/server"
import { serverClient } from "@/lib/supabase"

/**
 * The AI and Twenty routes spend the site owner's keys and read the owner's CRM, and anyone
 * can create an account. So they only answer people listed in OWNER_EMAILS (comma separated).
 * Returns a response to send back when the caller is not allowed, or null when they are.
 */
export async function requireOwner(req: Request): Promise<NextResponse | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "")
  if (!token) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const { data, error } = await serverClient().auth.getUser(token)
  if (error || !data.user) return NextResponse.json({ error: "Sign in again." }, { status: 401 })
  const owners = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  if (!data.user.email || !owners.includes(data.user.email.toLowerCase())) {
    return NextResponse.json({ error: "This feature is not available on your account." }, { status: 403 })
  }
  return null
}
