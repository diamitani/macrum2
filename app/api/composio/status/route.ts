import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { composioEntityId, composioKey, listConnectedAccounts } from "@/lib/composio-server"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const composio = composioKey(req)
  if (!composio.key) {
    return NextResponse.json({
      configured: false,
      source: "byok_required",
      hint: "Set COMPOSIO_API_KEY on the server, or paste a browser-only key in Agent Setup.",
      accounts: [],
    })
  }
  try {
    const entityId = composioEntityId(auth.userId)
    const accounts = await listConnectedAccounts(composio.key, entityId)
    return NextResponse.json({ configured: true, source: composio.source, entityId, accounts })
  } catch (error) {
    return NextResponse.json(
      { configured: true, ok: false, error: error instanceof Error ? error.message : "Could not reach Composio." },
      { status: 502 },
    )
  }
}
