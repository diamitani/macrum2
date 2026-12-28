import { NextResponse } from "next/server"
import { serverClient } from "@/lib/supabase"

export const runtime = "nodejs"

const SETUP_HINT =
  "Create a CRM webhook key in Macrum under CRM, Integrations. Send Authorization: Bearer <key> " +
  "and a JSON body with type lead or deal, a name, and an optional workspaceId."

interface Incoming {
  type?: string
  name?: string
  email?: string
  phone?: string
  company?: string
  amount?: number
  workspaceId?: string
  notes?: string
  stage?: string
}

function normalize(body: Incoming) {
  const type = body.type === "deal" ? "deal" : body.type === "lead" || body.type === "contact" ? "lead" : null
  const name = (body.name ?? "").trim()
  if (!type || !name) return null
  return {
    type,
    name: name.slice(0, 200),
    email: (body.email ?? "").trim().slice(0, 254) || undefined,
    phone: (body.phone ?? "").trim().slice(0, 40) || undefined,
    company: (body.company ?? "").trim().slice(0, 160) || undefined,
    amount: Number.isFinite(Number(body.amount)) ? Number(body.amount) : undefined,
    workspaceId: (body.workspaceId ?? "").trim().slice(0, 100) || undefined,
    notes: (body.notes ?? "").trim().slice(0, 4000) || undefined,
    stage: (body.stage ?? "").trim().slice(0, 40) || undefined,
  }
}

/** GET reports whether the webhook can accept keys. It never needs a secret in env. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: SETUP_HINT,
  })
}

export async function POST(req: Request) {
  const key = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim()
  if (!key) {
    return NextResponse.json({ error: "Missing webhook key.", hint: SETUP_HINT }, { status: 401 })
  }

  let body: Incoming
  try {
    body = (await req.json()) as Incoming
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 })
  }
  const payload = normalize(body)
  if (!payload) {
    return NextResponse.json({ error: "Send type (lead or deal) and a name." }, { status: 400 })
  }

  try {
    const client = serverClient({ "x-macrum-crm-key": key })
    const { data: hook, error: hookError } = await client
      .from("macrum_crm_hooks")
      .select("id, user_id")
      .maybeSingle()
    if (hookError) {
      return NextResponse.json(
        { error: "CRM webhook storage is not ready.", hint: "Apply the Macrum CRM webhook migration, then try again." },
        { status: 503 },
      )
    }
    if (!hook) {
      return NextResponse.json({ error: "Unknown or revoked webhook key.", hint: SETUP_HINT }, { status: 401 })
    }
    const { error } = await client.from("macrum_crm_inbox").insert({
      user_id: hook.user_id,
      hook_id: hook.id,
      payload,
    })
    if (error) {
      return NextResponse.json({ error: "Could not accept that webhook.", hint: SETUP_HINT }, { status: 503 })
    }
    return NextResponse.json({ ok: true, accepted: payload }, { status: 202 })
  } catch {
    return NextResponse.json({ error: "Macrum could not reach its database.", hint: SETUP_HINT }, { status: 503 })
  }
}
