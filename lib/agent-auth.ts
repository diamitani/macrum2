import { NextResponse } from "next/server"
import { serverClient } from "@/lib/supabase"

export async function requireSignedIn(req: Request): Promise<{ userId: string; token: string } | NextResponse> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "").trim()
  if (!token) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const { data, error } = await serverClient().auth.getUser(token)
  if (error || !data.user) return NextResponse.json({ error: "Sign in again." }, { status: 401 })
  return { userId: data.user.id, token }
}

export function isAuthError(value: { userId: string; token: string } | NextResponse): value is NextResponse {
  return value instanceof NextResponse
}
