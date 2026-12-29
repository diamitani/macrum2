"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import { useBusinesses } from "@/context/business-context"
import { useCloudList } from "@/context/cloud-context"
import { apiFetch } from "@/lib/api-fetch"
import { peopleFromCsv, type Incoming } from "@/lib/crm"
import { generateId } from "@/lib/utils"
import type { Deal } from "@/types/deal"
import type { Client } from "@/types"

type IncomingDeal = Pick<Deal, "hubspotId" | "name" | "amount" | "currency" | "stage" | "closeDate">

export function ImportDialog({ open, onOpenChange, companyId }: { open: boolean; onOpenChange: (open: boolean) => void; companyId?: string }) {
  const { businesses } = useBusinesses()
  const [people, setPeople] = useCloudList<Client>("person")
  const [deals, setDeals] = useCloudList<Deal>("deal")
  const [into, setInto] = useState("")
  const [key, setKey] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open) return
    setInto(companyId ?? "")
    setKey("")
    setError("")
  }, [open, companyId])

  /** Adds what is new. Anyone already here, by HubSpot id or email, is left as they are. */
  const add = (incoming: Incoming[], incomingDeals: IncomingDeal[], more = false) => {
    const now = new Date().toISOString()
    const ids = new Set(people.map((p) => p.hubspotId).filter(Boolean))
    const emails = new Set(people.map((p) => p.email?.toLowerCase()).filter(Boolean))
    // Rows without an email are matched on name and company instead.
    const who = (p: { name: string; company?: string }) => `${p.name}|${p.company ?? ""}`.toLowerCase()
    const names = new Set(people.map(who))
    const newPeople: Client[] = []
    for (const person of incoming) {
      const email = person.email.toLowerCase()
      if ((person.hubspotId && ids.has(person.hubspotId)) || (email ? emails.has(email) : names.has(who(person)))) continue
      names.add(who(person))
      if (email) emails.add(email)
      newPeople.push({ ...person, id: generateId(), businessId: into || undefined, createdAt: now as unknown as Date, updatedAt: now as unknown as Date })
    }
    const dealIds = new Set(deals.map((d) => d.hubspotId).filter(Boolean))
    const newDeals: Deal[] = incomingDeals
      .filter((d) => !d.hubspotId || !dealIds.has(d.hubspotId))
      .map((d) => ({ ...d, id: generateId(), companyId: into || undefined, activities: [], createdAt: now, updatedAt: now }))
    if (newPeople.length) setPeople((prev) => [...prev, ...newPeople])
    if (newDeals.length) setDeals((prev) => [...prev, ...newDeals])
    toast({
      title: `Added ${newPeople.length} ${newPeople.length === 1 ? "person" : "people"} and ${newDeals.length} ${newDeals.length === 1 ? "deal" : "deals"}`,
      description: more ? "HubSpot has more than 2,000 of one kind. Only the first 2,000 came over." : "Ones you already had were skipped.",
    })
    onOpenChange(false)
  }

  const fromHubSpot = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError("")
    try {
      const response = await apiFetch("/api/import/hubspot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? "That did not work. Try again.")
      add(body.people, body.deals, body.more)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const fromFile = async (file: File) => {
    setError("")
    if (file.size > 5_000_000) return setError("That file is over 5 MB. Split it and import each part.")
    const found = peopleFromCsv(await file.text()).slice(0, 5000)
    if (found.length === 0) return setError("No names or emails found. The first row needs headings such as Name and Email.")
    add(found, [])
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>Bring in your contacts</DialogTitle>
          <DialogDescription>Nothing in the other system changes. You can run this again later.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="import-into">Put them in</Label>
          <select id="import-into" value={into} onChange={(e) => setInto(e.target.value)} className="h-10 w-full rounded-md border bg-background px-2 text-sm">
            <option value="">No company yet</option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={fromHubSpot} className="space-y-2 border-t pt-4">
          <Label htmlFor="hubspot-key">HubSpot: contacts and deals</Label>
          <div className="flex gap-2">
            <Input id="hubspot-key" type="password" autoComplete="off" placeholder="Service key" value={key} onChange={(e) => setKey(e.target.value)} />
            <Button type="submit" disabled={busy || !key.trim()}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Import
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            In HubSpot: Settings, Integrations, Service keys. Give it read access to contacts and deals. Macrum uses the key once
            and does not keep it.
          </p>
        </form>

        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="csv-file">Spreadsheet (CSV): people</Label>
          <Input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ""
              if (file) void fromFile(file)
            }}
          />
          <p className="text-sm text-muted-foreground">Exports from Zoho, Salesforce, Google Contacts or your own sheet work.</p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
