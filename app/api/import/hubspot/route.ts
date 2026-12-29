import { NextResponse } from "next/server"
import { serverClient } from "@/lib/supabase"

/**
 * Reads contacts and deals from the signed-in person's HubSpot with a service key they paste.
 * The key is used for this one request and never stored or logged.
 */
export const runtime = "nodejs"
export const maxDuration = 60

const API = "https://api.hubapi.com/crm/objects/2026-09"
const MAX_PAGES = 20
const STAGES: Record<string, string> = {
  appointmentscheduled: "lead",
  qualifiedtobuy: "qualified",
  presentationscheduled: "proposal",
  decisionmakerboughtin: "negotiation",
  contractsent: "negotiation",
  closedwon: "won",
  closedlost: "lost",
}
type Row = { id: string; properties: Record<string, string | null> }
const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

class HubSpotError extends Error {
  constructor(public status: number) {
    super(`HubSpot ${status}`)
  }
}

async function list(object: "contacts" | "deals", properties: string, key: string) {
  const rows: Row[] = []
  let after = ""
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `${API}/${object}?limit=100&properties=${properties}${after ? `&after=${encodeURIComponent(after)}` : ""}`
    const response = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(20_000) })
    if (!response.ok) throw new HubSpotError(response.status)
    const body = (await response.json()) as { results: Row[]; paging?: { next?: { after: string } } }
    rows.push(...body.results)
    after = body.paging?.next?.after ?? ""
    if (!after) return { rows, more: false }
  }
  return { rows, more: true }
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "")
  if (!token) return fail("Sign in first.", 401)
  const { data, error } = await serverClient().auth.getUser(token)
  if (error || !data.user) return fail("Sign in again.", 401)

  const body = (await req.json().catch(() => null)) as { key?: unknown } | null
  const key = typeof body?.key === "string" ? body.key.trim() : ""
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(key)) return fail("That does not look like a HubSpot service key.", 400)

  try {
    const [contacts, deals] = await Promise.all([
      list("contacts", "firstname,lastname,email,phone,jobtitle,company", key),
      list("deals", "dealname,amount,dealstage,closedate,deal_currency_code", key),
    ])
    const text = (value: string | null | undefined) => value?.slice(0, 300) || undefined
    return NextResponse.json({
      more: contacts.more || deals.more,
      people: contacts.rows.map(({ id, properties: p }) => ({
        hubspotId: id,
        name: [p.firstname, p.lastname].filter(Boolean).join(" ") || p.email || "No name",
        email: text(p.email) ?? "",
        phone: text(p.phone),
        title: text(p.jobtitle),
        company: text(p.company),
      })),
      deals: deals.rows.map(({ id, properties: p }) => ({
        hubspotId: id,
        name: text(p.dealname) ?? "Deal",
        amount: Number(p.amount) || 0,
        currency: text(p.deal_currency_code) ?? "USD",
        // Stages you made yourself in HubSpot have other ids; they start as leads here.
        stage: STAGES[p.dealstage ?? ""] ?? "lead",
        closeDate: p.closedate?.slice(0, 10),
      })),
    })
  } catch (problem) {
    const status = problem instanceof HubSpotError ? problem.status : 0
    console.error("hubspot import:", status || "network")
    if (status === 401) return fail("HubSpot did not accept that key. Copy it again.", 400)
    if (status === 403) return fail("The key is missing a permission: contacts and deals, read.", 400)
    return fail("HubSpot did not answer. Try again.", 502)
  }
}
