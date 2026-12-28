/**
 * HubSpot CRM — SERVER ONLY.
 * Reads HUBSPOT_ACCESS_TOKEN from server env. Never import from client code.
 */
if (typeof window !== "undefined") {
  throw new Error("lib/hubspot.ts is server-only and must not be imported into client code.")
}

export const HUBSPOT_SETUP_HINT =
  "Set HUBSPOT_ACCESS_TOKEN as a server environment variable, then redeploy. " +
  "Create a private app token in HubSpot with CRM read/write scopes. Nothing is stored in the browser or in git."

const BASE = "https://api.hubapi.com"
const TIMEOUT_MS = 25_000

export function hubspotConfig() {
  const key = process.env.HUBSPOT_ACCESS_TOKEN?.trim()
  return { key, configured: Boolean(key) }
}

export class HubspotNotConfiguredError extends Error {
  constructor() {
    super("HubSpot is not configured.")
    this.name = "HubspotNotConfiguredError"
  }
}

async function hubspotFetch(path: string, init: RequestInit = {}) {
  const { key } = hubspotConfig()
  if (!key) throw new HubspotNotConfiguredError()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      const message =
        typeof payload === "object" && payload && "message" in payload
          ? String((payload as { message: unknown }).message)
          : `HubSpot returned ${response.status}.`
      const error = new Error(message) as Error & { status?: number }
      error.status = response.status
      throw error
    }
    return payload
  } catch (error) {
    if ((error as Error).name === "AbortError") throw new Error("HubSpot timed out. Try again.")
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export async function hubspotStatus() {
  const payload = (await hubspotFetch("/crm/v3/objects/contacts?limit=1")) as { results?: unknown[] }
  return { ok: true, sampleCount: payload.results?.length ?? 0 }
}

export async function hubspotList(type: "contacts" | "companies" | "deals") {
  const properties =
    type === "contacts"
      ? "email,firstname,lastname,phone,company,jobtitle,lifecyclestage"
      : type === "companies"
        ? "name,domain,industry,numberofemployees,annualrevenue"
        : "dealname,amount,dealstage,closedate,pipeline"
  const payload = (await hubspotFetch(`/crm/v3/objects/${type}?limit=100&properties=${properties}`)) as {
    results?: { id: string; properties?: Record<string, string | null> }[]
  }
  return (payload.results ?? []).map((row) => ({ id: row.id, ...(row.properties ?? {}) }))
}

export async function hubspotCreate(
  type: "contacts" | "companies" | "deals",
  properties: Record<string, string>,
) {
  return hubspotFetch(`/crm/v3/objects/${type}`, {
    method: "POST",
    body: JSON.stringify({ properties }),
  })
}
