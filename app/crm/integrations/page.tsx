"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { TwentyIntegration } from "@/components/settings/twenty-integration"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import { useBusinesses } from "@/context/business-context"
import { useClientContext } from "@/context/client-context"
import { useDeals } from "@/context/deal-context"
import { apiFetch } from "@/lib/api-fetch"
import { downloadCsv, parseCsv } from "@/lib/crm"
import { randomToken, sha256Hex } from "@/lib/random-token"
import { supabase } from "@/lib/supabase"
import type { DealStage } from "@/types/deal"

interface InboxRow {
  id: string
  payload: {
    type: "lead" | "deal"
    name: string
    email?: string
    phone?: string
    company?: string
    amount?: number
    workspaceId?: string
    notes?: string
    stage?: string
  }
}

export default function CrmIntegrationsPage() {
  const { businesses, addBusiness } = useBusinesses()
  const { clients, addClient } = useClientContext()
  const { deals, addDeal } = useDeals()
  const [hubspot, setHubspot] = useState<{ configured?: boolean; ok?: boolean; hint?: string; error?: string; status?: number } | null>(null)
  const [hookName, setHookName] = useState("")
  const [createdKey, setCreatedKey] = useState<string | null>(null)
  const [hooks, setHooks] = useState<{ id: string; name: string; key_hint: string }[]>([])

  const checkHubspot = useCallback(async () => {
    try {
      const res = await apiFetch("/api/crm/hubspot")
      const data = (await res.json()) as { configured?: boolean; ok?: boolean; hint?: string; error?: string }
      setHubspot({ ...data, status: res.status })
    } catch {
      setHubspot({ configured: false, error: "Could not reach the HubSpot status route." })
    }
  }, [])

  const loadHooks = useCallback(async () => {
    const { data } = await supabase().from("macrum_crm_hooks").select("id, name, key_hint").is("revoked_at", null)
    setHooks(data ?? [])
  }, [])

  const importInbox = useCallback(async () => {
    const { data } = await supabase().from("macrum_crm_inbox").select("id, payload").is("consumed_at", null)
    const rows = (data ?? []) as InboxRow[]
    for (const row of rows) {
      const payload = row.payload
      if (payload.type === "deal") {
        await addDeal({
          name: payload.name,
          amount: payload.amount ?? 0,
          currency: "USD",
          stage: (payload.stage as DealStage) || "lead",
          companyId: payload.workspaceId,
          notes: payload.notes,
        })
      } else {
        addClient({
          name: payload.name,
          email: payload.email || `${payload.name.toLowerCase().replace(/\s+/g, ".")}@inbound.invalid`,
          phone: payload.phone,
          company: payload.company,
          businessId: payload.workspaceId,
          notes: payload.notes,
          lifecycleStage: "lead",
          leadSource: "webhook",
        })
      }
      await supabase().from("macrum_crm_inbox").update({ consumed_at: new Date().toISOString() }).eq("id", row.id)
    }
    if (rows.length) toast({ title: `Imported ${rows.length} webhook ${rows.length === 1 ? "item" : "items"}` })
  }, [addClient, addDeal])

  useEffect(() => {
    void checkHubspot()
    void loadHooks()
    void importInbox()
  }, [checkHubspot, importInbox, loadHooks])

  const pullHubspot = async (type: "contacts" | "companies" | "deals") => {
    const res = await apiFetch("/api/crm/hubspot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pull", type }),
    })
    const data = await res.json()
    if (!res.ok) {
      toast({ title: "HubSpot pull failed", description: data.hint || data.error, variant: "destructive" })
      return
    }
    const records = (data.records ?? []) as Record<string, string>[]
    if (type === "contacts") {
      for (const row of records) {
        const email = row.email || ""
        if (email && clients.some((person) => person.email === email || person.hubspotId === row.id)) continue
        addClient({
          name: [row.firstname, row.lastname].filter(Boolean).join(" ") || email || "HubSpot contact",
          email: email || `${row.id}@hubspot.invalid`,
          phone: row.phone || undefined,
          company: row.company || undefined,
          title: row.jobtitle || undefined,
          hubspotId: row.id,
          lifecycleStage: "lead",
          leadSource: "hubspot",
        })
      }
    }
    if (type === "companies") {
      for (const row of records) {
        if (businesses.some((company) => company.hubspotId === row.id || company.name === row.name)) continue
        addBusiness({
          name: row.name || "HubSpot company",
          description: "",
          industry: row.industry || "",
          status: "active",
          website: row.domain ? `https://${row.domain}` : undefined,
          domain: row.domain,
          hubspotId: row.id,
        })
      }
    }
    if (type === "deals") {
      for (const row of records) {
        if (deals.some((deal) => deal.hubspotId === row.id || deal.name === row.dealname)) continue
        await addDeal({
          name: row.dealname || "HubSpot deal",
          amount: Number(row.amount) || 0,
          currency: "USD",
          stage: "lead",
          closeDate: row.closedate || undefined,
          hubspotId: row.id,
        })
      }
    }
    toast({ title: `Pulled ${records.length} ${type} from HubSpot` })
  }

  const exportCsv = (kind: "contacts" | "companies" | "deals") => {
    if (kind === "contacts") {
      downloadCsv("macrum-contacts.csv", [
        ["name", "email", "phone", "title", "company", "lifecycleStage", "owner", "leadSource", "tags"],
        ...clients.map((person) => [
          person.name,
          person.email,
          person.phone ?? "",
          person.title ?? "",
          person.company ?? "",
          person.lifecycleStage ?? "lead",
          person.owner ?? "",
          person.leadSource ?? "",
          (person.tags ?? []).join("|"),
        ]),
      ])
    }
    if (kind === "companies") {
      downloadCsv("macrum-companies.csv", [
        ["name", "industry", "domain", "status", "size", "mrr", "arr"],
        ...businesses.map((company) => [
          company.name,
          company.industry,
          company.domain ?? "",
          company.status,
          company.size ?? "",
          String(company.mrr ?? ""),
          String(company.arr ?? ""),
        ]),
      ])
    }
    if (kind === "deals") {
      downloadCsv("macrum-deals.csv", [
        ["name", "amount", "currency", "stage", "closeDate", "companyId", "contactId"],
        ...deals.map((deal) => [
          deal.name,
          String(deal.amount),
          deal.currency,
          deal.stage,
          deal.closeDate ?? "",
          deal.companyId ?? "",
          deal.contactId ?? "",
        ]),
      ])
    }
  }

  const importCsv = async (kind: "contacts" | "companies" | "deals", file: File) => {
    const rows = parseCsv(await file.text())
    const [header, ...body] = rows
    if (!header) return
    const index = (name: string) => header.findIndex((cell) => cell.trim().toLowerCase() === name.toLowerCase())
    if (kind === "contacts") {
      for (const row of body) {
        const name = row[index("name")]?.trim()
        const email = row[index("email")]?.trim()
        if (!name || !email) continue
        addClient({ name, email, phone: row[index("phone")], lifecycleStage: "lead", leadSource: "csv" })
      }
    }
    if (kind === "companies") {
      for (const row of body) {
        const name = row[index("name")]?.trim()
        if (!name) continue
        addBusiness({
          name,
          description: "",
          industry: row[index("industry")] || "",
          status: "active",
          domain: row[index("domain")],
        })
      }
    }
    if (kind === "deals") {
      for (const row of body) {
        const name = row[index("name")]?.trim()
        if (!name) continue
        await addDeal({
          name,
          amount: Number(row[index("amount")]) || 0,
          currency: row[index("currency")] || "USD",
          stage: "lead",
        })
      }
    }
    toast({ title: `Imported ${body.length} ${kind} rows` })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">CRM integrations</h1>
        <p className="text-muted-foreground">HubSpot, Twenty, CSV, and inbound webhooks. CSV works with no keys.</p>
        <Link href="/crm" className="text-sm underline">
          Back to CRM
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>HubSpot</CardTitle>
          <CardDescription>Pull contacts, companies, and deals when HUBSPOT_ACCESS_TOKEN is set on the server.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">
            {hubspot?.status === 403
              ? hubspot.error || "HubSpot is limited to the owner account."
              : hubspot?.configured
                ? hubspot.ok === false
                  ? hubspot.error
                  : "HubSpot is connected."
                : hubspot?.hint || hubspot?.error || "HubSpot is not configured. Add HUBSPOT_ACCESS_TOKEN in the server environment."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void checkHubspot()}>
              Test HubSpot
            </Button>
            <Button variant="outline" disabled={!hubspot?.configured} onClick={() => void pullHubspot("contacts")}>
              Pull contacts
            </Button>
            <Button variant="outline" disabled={!hubspot?.configured} onClick={() => void pullHubspot("companies")}>
              Pull companies
            </Button>
            <Button variant="outline" disabled={!hubspot?.configured} onClick={() => void pullHubspot("deals")}>
              Pull deals
            </Button>
          </div>
        </CardContent>
      </Card>

      <TwentyIntegration />

      <Card>
        <CardHeader>
          <CardTitle>CSV import and export</CardTitle>
          <CardDescription>Works immediately. No external keys required.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(["contacts", "companies", "deals"] as const).map((kind) => (
            <div key={kind} className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm capitalize">{kind}</span>
              <Button size="sm" variant="outline" onClick={() => exportCsv(kind)}>
                Export
              </Button>
              <Input
                type="file"
                accept=".csv,text/csv"
                aria-label={`Import ${kind} CSV`}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""
                  if (file) void importCsv(kind, file)
                }}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Inbound webhook</CardTitle>
          <CardDescription>
            Point n8n, Zapier, or another CRM at <code>/api/crm/webhook</code> with a key from this page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={async (event) => {
              event.preventDefault()
              const key = `mcrcrm_${randomToken()}`
              const { error } = await supabase()
                .from("macrum_crm_hooks")
                .insert({ name: hookName.trim(), key_hash: await sha256Hex(key), key_hint: `...${key.slice(-4)}` })
              if (error) {
                toast({ title: "Could not create webhook key", variant: "destructive" })
                return
              }
              setCreatedKey(key)
              setHookName("")
              void loadHooks()
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="hook-name">Key name</Label>
              <Input id="hook-name" value={hookName} onChange={(event) => setHookName(event.target.value)} required />
            </div>
            <Button type="submit">Create webhook key</Button>
          </form>
          {createdKey && (
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
              {`POST ${typeof window === "undefined" ? "" : window.location.origin}/api/crm/webhook
Authorization: Bearer ${createdKey}
Content-Type: application/json

{"type":"lead","name":"Ada Lovelace","email":"ada@example.com","workspaceId":""}`}
            </pre>
          )}
          <ul className="text-sm">
            {hooks.map((hook) => (
              <li key={hook.id}>
                {hook.name} · ends in {hook.key_hint.replace(/\./g, "")}
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={() => void importInbox()}>
            Import waiting webhook items
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
