import { NextResponse } from "next/server"

/** GET /api/ready: says the app is up. Nothing about its configuration. */
export async function GET() {
  return NextResponse.json({ ok: true })
}
