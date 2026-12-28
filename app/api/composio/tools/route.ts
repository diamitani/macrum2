import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { composioKey, listToolkitTools, toOpenAiTools } from "@/lib/composio-server"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const composio = composioKey(req)
  if (!composio.key) {
    return NextResponse.json({ error: "No Composio API key configured", setupRequired: true, tools: [] }, { status: 402 })
  }
  const toolkits = new URL(req.url).searchParams.get("toolkits")?.split(",").map((item) => item.trim()).filter(Boolean) ?? []
  if (toolkits.length === 0) return NextResponse.json({ error: "Pass toolkits=gmail,slack" }, { status: 400 })
  try {
    const tools = await listToolkitTools(composio.key, toolkits)
    return NextResponse.json({ tools: toOpenAiTools(tools) })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load Composio tools." }, { status: 502 })
  }
}
