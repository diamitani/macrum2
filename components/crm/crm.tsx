"use client"

import { useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { Download, Plus, Search } from "lucide-react"
import { ImportDialog } from "@/components/crm/import-dialog"
import { Pipeline } from "@/components/crm/pipeline"
import { TwentyBadge } from "@/components/twenty-badge"
import { DealCreateDialog } from "@/components/deal-create-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBusinesses } from "@/context/business-context"
import { useClientContext } from "@/context/client-context"
import { useDeals } from "@/context/deal-context"
import { followUps, isOpenDeal, lastTouch } from "@/lib/crm"
import { formatDealAmount, DEAL_STAGES } from "@/types/deal"

/** People, deals and who to get back to: for one company, or for all of them. */
export function Crm({ companyId }: { companyId?: string }) {
  const { clients } = useClientContext()
  const { deals } = useDeals()
  const { businesses, getBusiness } = useBusinesses()
  const [filter, setFilter] = useState("all")
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)

  const scope = companyId ?? (filter === "all" ? undefined : filter)
  const people = scope ? clients.filter((p) => p.businessId === scope) : clients
  const own = scope ? deals.filter((d) => d.companyId === scope) : deals
  const open = own.filter(isOpenDeal)
  const total = open.reduce((sum, d) => sum + d.amount, 0)
  const likely = open.reduce((sum, d) => sum + d.amount * (DEAL_STAGES.find((s) => s.value === d.stage)?.weight ?? 0), 0)
  const due = followUps(people, own)

  const words = query.trim().toLowerCase()
  const shown = people
    .filter((p) => !words || [p.name, p.email, p.company, p.title, p.phone].join(" ").toLowerCase().includes(words))
    .sort((a, b) => a.name.localeCompare(b.name))
  const companyName = (id?: string) => (id ? getBusiness(id)?.name : undefined)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {!companyId && (
          <select aria-label="Company" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 max-w-[14rem] rounded-md border bg-background px-2 text-sm">
            <option value="all">All companies</option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <Button variant="outline" className="ml-auto" onClick={() => setImporting(true)}>
          <Download className="mr-2 h-4 w-4" />
          Import
        </Button>
        <Button asChild variant="outline">
          <Link href={scope ? `/contacts/new?businessId=${scope}` : "/contacts/new"}>
            <Plus className="mr-2 h-4 w-4" />
            Person
          </Link>
        </Button>
        <Button onClick={() => setAdding(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Deal
        </Button>
      </div>

      <dl className="flex flex-wrap gap-x-10 gap-y-2">
        {[
          ["Open deals", formatDealAmount(total)],
          ["Likely to close", formatDealAmount(likely)],
          ["To follow up", String(due.length)],
          ["People", String(people.length)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-bold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>

      <Tabs defaultValue="follow">
        <TabsList>
          <TabsTrigger value="follow">Follow up</TabsTrigger>
          <TabsTrigger value="deals">Deals</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
        </TabsList>
        <TabsContent value="follow" className="mt-4">
          {due.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              No one is waiting. Set a follow-up date on a person or deal and they show up here on the day.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {due.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50">
                    <span>
                      <span className="block text-sm font-medium">{item.name}</span>
                      <span className="block text-xs text-muted-foreground">{companyName(item.companyId)}</span>
                    </span>
                    <span className={item.late ? "text-sm font-medium text-red-700 dark:text-red-300" : "text-sm text-muted-foreground"}>{item.why}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="deals" className="mt-4">
          {own.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No deals yet. Add one, or import from HubSpot.</p>
          ) : (
            <Pipeline deals={own} />
          )}
        </TabsContent>
        <TabsContent value="people" className="mt-4 space-y-3">
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Search people" placeholder="Search people" className="pl-8" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {shown.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              {people.length === 0 ? "No one here yet. Add a person, or import your list." : "No one matches."}
            </p>
          ) : (
            <>
              <ul className="divide-y rounded-lg border">
                {shown.slice(0, 200).map((person) => {
                  const last = lastTouch(person.activities)
                  return (
                    <li key={person.id}>
                      <Link href={`/contacts/${person.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{person.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[person.title, person.company ?? (!companyId && companyName(person.businessId)), person.email].filter(Boolean).join(", ")}
                          </span>
                        </span>
                        <TwentyBadge twentyId={person.twentyId} />
                        <span className="text-xs text-muted-foreground">{last ? `Last contact ${format(new Date(last), "MMM d")}` : "Not contacted yet"}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {shown.length > 200 && <p className="text-sm text-muted-foreground">Showing 200 of {shown.length}. Search to narrow it.</p>}
            </>
          )}
        </TabsContent>
      </Tabs>

      <DealCreateDialog open={adding} onOpenChange={setAdding} defaultCompanyId={scope} />
      <ImportDialog open={importing} onOpenChange={setImporting} companyId={scope} />
    </div>
  )
}
