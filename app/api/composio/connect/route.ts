import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { composioEntityId, composioKey, createConnectLink } from "@/lib/composio-server"

export const runtime = "nodejs"

export async function POST(req: Request) {
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const composio = composioKey(req)
  if (!composio.key) {
    return NextResponse.json({ error: "No Composio API key configured", setupRequired: true }, { status: 402 })
  }
  const body = (await req.json().catch(() => null)) as { toolkit?: string; callbackUrl?: string } | null
  const toolkit = body?.toolkit?.trim().toLowerCase()
  if (!toolkit) return NextResponse.json({ error: "Choose a toolkit such as gmail or slack." }, { status: 400 })
  try {
    const origin = new URL(req.url).origin
    const payload = (await createConnectLink(
      composio.key,
      toolkit,
      composioEntityId(auth.userId),
      body?.callbackUrl || `${origin}/agents/setup`,
    )) as { redirect_url?: string; redirectUrl?: string; link?: string }
    const url = payload.redirect_url || payload.redirectUrl || payload.link
    if (!url) return NextResponse.json({ error: "Composio did not return a connect URL.", payload }, { status: 502 })
    return NextResponse.json({ url })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not start the connection." }, { status: 502 })
  }
}
