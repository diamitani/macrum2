/** Browser-only BYOK keys. Never send these to git or logs. */
export const OPENROUTER_BYOK_KEY = "macrum_byok_openrouter"
export const COMPOSIO_BYOK_KEY = "macrum_byok_composio"
export const AGENT_CHAT_KEY = "macrum_agent_chats"

export function readByok(key: string): string {
  if (typeof window === "undefined") return ""
  try {
    return localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}

export function writeByok(key: string, value: string) {
  if (typeof window === "undefined") return
  try {
    if (value.trim()) localStorage.setItem(key, value.trim())
    else localStorage.removeItem(key)
  } catch {
    // Private mode: the key lasts only for this visit if kept in memory by the form.
  }
}

export function byokHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  const openrouter = readByok(OPENROUTER_BYOK_KEY)
  const composio = readByok(COMPOSIO_BYOK_KEY)
  if (openrouter) headers["x-openrouter-key"] = openrouter
  if (composio) headers["x-composio-key"] = composio
  return headers
}
