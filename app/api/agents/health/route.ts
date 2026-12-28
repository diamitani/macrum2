import { NextResponse } from "next/server"
import { BUILTIN_TOOLS } from "@/lib/agent-workspace-tools"
import { composioKey } from "@/lib/composio-server"
import { DEFAULT_FREE_MODEL, FREE_FALLBACKS, openRouterKey } from "@/lib/openrouter"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const openrouter = openRouterKey(req)
  const composio = composioKey(req)
  return NextResponse.json({
    ok: true,
    openrouter: openrouter.source === "missing" ? "byok_required" : "server_env",
    composio: composio.source === "missing" ? "byok_required" : "server_env",
    defaultModel: DEFAULT_FREE_MODEL,
    fallbackModels: FREE_FALLBACKS,
    builtinTools: BUILTIN_TOOLS.map((tool) => tool.function.name),
  })
}
