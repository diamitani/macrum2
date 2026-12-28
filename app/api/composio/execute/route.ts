import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { composioEntityId, composioKey, executeComposioTool } from "@/lib/composio-server"

export const runtime = "nodejs"

export async function POST(req: Request) {
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const composio = composioKey(req)
  if (!composio.key) {
    return NextResponse.json({ error: "No Composio API key configured", setupRequired: true }, { status: 402 })
  }
  const body = (await req.json().catch(() => null)) as { slug?: string; arguments?: Record<string, unknown> } | null
  if (!body?.slug) return NextResponse.json({ error: "slug is required." }, { status: 400 })
  try {
    const result = await executeComposioTool(composio.key, body.slug, composioEntityId(auth.userId), body.arguments ?? {})
    return NextResponse.json({ ok: true, result })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Tool execution failed." }, { status: 502 })
  }
}
