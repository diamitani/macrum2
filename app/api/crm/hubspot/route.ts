import { NextResponse } from "next/server"
import { requireOwner } from "@/lib/require-owner"
import {
  HUBSPOT_SETUP_HINT,
  HubspotNotConfiguredError,
  hubspotConfig,
  hubspotCreate,
  hubspotList,
  hubspotStatus,
} from "@/lib/hubspot"

export const runtime = "nodejs"

const TYPES = ["contacts", "companies", "deals"] as const
type HubspotType = (typeof TYPES)[number]

function isType(value: unknown): value is HubspotType {
  return typeof value === "string" && (TYPES as readonly string[]).includes(value)
}

/** GET /api/crm/hubspot — connection status. Never echoes the token. */
export async function GET(req: Request) {
  const denied = await requireOwner(req)
  if (denied) return denied
  if (!hubspotConfig().configured) {
    return NextResponse.json({ configured: false, hint: HUBSPOT_SETUP_HINT }, { status: 503 })
  }
  try {
    const status = await hubspotStatus()
    return NextResponse.json({ configured: true, ...status })
  } catch (error) {
    const status = (error as { status?: number }).status
    return NextResponse.json(
      {
        configured: true,
        ok: false,
        error: error instanceof Error ? error.message : "Could not reach HubSpot.",
        hint: status === 401 ? "HubSpot rejected the token. Create a new private app token." : HUBSPOT_SETUP_HINT,
      },
      { status: status === 401 ? 401 : 502 },
    )
  }
}

/**
 * POST /api/crm/hubspot
 * { action: "pull" | "push", type: "contacts" | "companies" | "deals", records?: object[] }
 */
export async function POST(req: Request) {
  const denied = await requireOwner(req)
  if (denied) return denied
  if (!hubspotConfig().configured) {
    return NextResponse.json({ error: "HubSpot is not configured.", hint: HUBSPOT_SETUP_HINT }, { status: 503 })
  }

  let body: { action?: string; type?: string; records?: Record<string, string>[] }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 })
  }
  if (!isType(body.type)) {
    return NextResponse.json({ error: "type must be contacts, companies, or deals." }, { status: 400 })
  }

  try {
    if (body.action === "pull") {
      const records = await hubspotList(body.type)
      return NextResponse.json({ type: body.type, records })
    }
    if (body.action === "push") {
      const records = Array.isArray(body.records) ? body.records.slice(0, 50) : []
      if (records.length === 0) return NextResponse.json({ error: "Send at least one record to push." }, { status: 400 })
      const created = []
      for (const properties of records) {
        created.push(await hubspotCreate(body.type, properties))
      }
      return NextResponse.json({ type: body.type, pushed: created.length })
    }
    return NextResponse.json({ error: "action must be pull or push." }, { status: 400 })
  } catch (error) {
    if (error instanceof HubspotNotConfiguredError) {
      return NextResponse.json({ error: error.message, hint: HUBSPOT_SETUP_HINT }, { status: 503 })
    }
    const status = (error as { status?: number }).status ?? 502
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "HubSpot request failed." },
      { status },
    )
  }
}
