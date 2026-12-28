/** OpenRouter chat — SERVER ONLY. Never import from client components. */
if (typeof window !== "undefined") {
  throw new Error("lib/openrouter.ts is server-only.")
}

export const OPENROUTER_BASE = "https://openrouter.ai/api/v1"
export const DEFAULT_FREE_MODEL = process.env.OPENROUTER_DEFAULT_MODEL || "openrouter/free"
export const FREE_FALLBACKS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen3-coder:free",
  "google/gemma-3-27b-it:free",
]

export function openRouterKey(req: Request): { key: string | null; source: "server_env" | "byok" | "missing" } {
  const byok = req.headers.get("x-openrouter-key")?.trim()
  if (byok) return { key: byok, source: "byok" }
  const env = process.env.OPENROUTER_API_KEY?.trim() || process.env.AI_API_KEY?.trim()
  if (env) return { key: env, source: "server_env" }
  return { key: null, source: "missing" }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool"
  content: string
  tool_call_id?: string
  tool_calls?: ToolCall[]
}

export interface ToolCall {
  id: string
  type: "function"
  function: { name: string; arguments: string }
}

export interface OpenAiTool {
  type: "function"
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export async function openRouterChat(input: {
  key: string
  model: string
  fallbacks: string[]
  messages: ChatMessage[]
  tools: OpenAiTool[]
}): Promise<{ model: string; message: ChatMessage }> {
  const models = [input.model, ...input.fallbacks.filter((item) => item !== input.model)]
  let lastError = "OpenRouter request failed."
  for (const model of models) {
    const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://macrum.vercel.app",
        "X-Title": "Macrum OS",
      },
      body: JSON.stringify({
        model,
        messages: input.messages,
        tools: input.tools.length ? input.tools : undefined,
        tool_choice: input.tools.length ? "auto" : undefined,
      }),
    })
    const payload = (await response.json().catch(() => ({}))) as {
      error?: { message?: string }
      choices?: { message?: ChatMessage }[]
    }
    if (!response.ok) {
      lastError = payload.error?.message || `OpenRouter returned ${response.status}.`
      continue
    }
    const message = payload.choices?.[0]?.message
    if (!message) {
      lastError = "OpenRouter returned an empty response."
      continue
    }
    return { model, message }
  }
  throw new Error(lastError)
}
