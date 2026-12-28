/** Composio REST helper — SERVER ONLY. */
if (typeof window !== "undefined") {
  throw new Error("lib/composio-server.ts is server-only.")
}

const BASE = "https://backend.composio.dev/api/v3"

export function composioKey(req: Request): { key: string | null; source: "server_env" | "byok" | "missing" } {
  const byok = req.headers.get("x-composio-key")?.trim()
  if (byok) return { key: byok, source: "byok" }
  const env = process.env.COMPOSIO_API_KEY?.trim()
  if (env) return { key: env, source: "server_env" }
  return { key: null, source: "missing" }
}

export function composioEntityId(userId?: string) {
  return process.env.COMPOSIO_ENTITY_ID?.trim() || userId || "macrum"
}

async function composioFetch(key: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "x-api-key": key,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload && "message" in payload
        ? String((payload as { message: unknown }).message)
        : `Composio returned ${response.status}.`
    throw new Error(message)
  }
  return payload
}

export async function listConnectedAccounts(key: string, userId: string) {
  const payload = (await composioFetch(
    key,
    `/connected_accounts?user_ids=${encodeURIComponent(userId)}&limit=50`,
  )) as { items?: unknown[]; data?: unknown[] }
  return payload.items ?? payload.data ?? []
}

export async function listToolkitTools(key: string, toolkits: string[]) {
  const tools: {
    slug: string
    name: string
    description: string
    input_parameters?: Record<string, unknown>
  }[] = []
  for (const toolkit of toolkits) {
    const payload = (await composioFetch(
      key,
      `/tools?toolkit_slug=${encodeURIComponent(toolkit)}&toolkit_versions=latest&limit=20`,
    )) as { items?: typeof tools; data?: typeof tools }
    tools.push(...(payload.items ?? payload.data ?? []))
  }
  return tools
}

export function toOpenAiTools(
  tools: { slug: string; name?: string; description?: string; input_parameters?: Record<string, unknown> }[],
) {
  return tools.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.slug,
      description: tool.description || tool.name || tool.slug,
      parameters: tool.input_parameters ?? { type: "object", properties: {} },
    },
  }))
}

export async function createConnectLink(key: string, toolkit: string, userId: string, callbackUrl: string) {
  return composioFetch(key, "/connected_accounts/link", {
    method: "POST",
    body: JSON.stringify({
      toolkit: { slug: toolkit },
      user_id: userId,
      callback_url: callbackUrl,
    }),
  })
}

export async function executeComposioTool(
  key: string,
  slug: string,
  userId: string,
  args: Record<string, unknown>,
) {
  return composioFetch(key, `/tools/execute/${encodeURIComponent(slug)}`, {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      arguments: args,
      toolkit_versions: "latest",
    }),
  })
}
