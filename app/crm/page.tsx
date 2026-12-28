"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { CrmActivityPanel } from "@/components/crm-activity"
import { DealCreateDialog } from "@/components/deal-create-dialog"
import { EntityCms } from "@/components/entity-cms"
import { EntityFiles } from "@/components/entity-files"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBusinesses } from "@/context/business-context"
import { useClientContext } from "@/context/client-context"
import { useDeals } from "@/context/deal-context"
import { useProjects } from "@/context/project-context"
import { LIFECYCLE_STAGES, dealProbability, isOpenDeal, weightedDealValue, type LifecycleStage } from "@/lib/crm"
import { DEAL_STAGES, formatDealAmount, type DealStage } from "@/types/deal"

export default function CrmPage() {
  const { businesses, updateBusiness } = useBusinesses()
  const { clients, addClient, updateClient, deleteClient } = useClientContext()
  const { deals, updateDeal } = useDeals()
  const { projects } = useProjects()
  const [workspace, setWorkspace] = useState("all")
  const [query, setQuery] = useState("")
  const [view, setView] = useState<"board" | "list">("board")
  const [createDeal, setCreateDeal] = useState(false)
  const [selectedContact, setSelectedContact] = useState<string | null>(null)
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null)
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    phone: "",
    title: "",
    owner: "",
    leadSource: "",
    tags: "",
    lifecycleStage: "lead" as LifecycleStage,
    businessId: "",
  })

  const companies = workspace === "all" ? businesses : businesses.filter((item) => item.id === workspace)
  const companyIds = new Set(companies.map((item) => item.id))
  const contacts = clients.filter((person) => {
    const inWorkspace = workspace === "all" || person.businessId === workspace
    const q = query.trim().toLowerCase()
    return (
      inWorkspace &&
      (!q ||
        person.name.toLowerCase().includes(q) ||
        (person.email ?? "").toLowerCase().includes(q) ||
        (person.company ?? "").toLowerCase().includes(q))
    )
  })
  const scopedDeals = deals.filter((deal) => workspace === "all" || deal.companyId === workspace)
  const contact = clients.find((person) => person.id === selectedContact)
  const company = businesses.find((item) => item.id === selectedCompany)

  const pipeline = useMemo(() => {
    const open = scopedDeals.filter((deal) => isOpenDeal(deal.stage))
    return {
      open: open.reduce((sum, deal) => sum + (deal.amount || 0), 0),
      weighted: scopedDeals.reduce((sum, deal) => sum + weightedDealValue(deal), 0),
      won: scopedDeals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + (deal.amount || 0), 0),
    }
  }, [scopedDeals])

  const addContact = () => {
    if (!contactForm.name.trim() || !contactForm.email.trim()) return
    const created = addClient({
      name: contactForm.name.trim(),
      email: contactForm.email.trim(),
      phone: contactForm.phone.trim() || undefined,
      title: contactForm.title.trim() || undefined,
      owner: contactForm.owner.trim() || undefined,
      leadSource: contactForm.leadSource.trim() || undefined,
      tags: contactForm.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      lifecycleStage: contactForm.lifecycleStage,
      businessId: contactForm.businessId || (workspace !== "all" ? workspace : undefined),
      company: businesses.find((item) => item.id === (contactForm.businessId || workspace))?.name,
    })
    setSelectedContact(created.id)
    setContactForm({
      name: "",
      email: "",
      phone: "",
      title: "",
      owner: "",
      leadSource: "",
      tags: "",
      lifecycleStage: "lead",
      businessId: "",
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">CRM</h1>
          <p className="text-muted-foreground">Contacts, accounts, and pipeline for one workspace or every workspace.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={workspace} onValueChange={setWorkspace}>
            <SelectTrigger className="w-[220px]" aria-label="Workspace filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All workspaces</SelectItem>
              {businesses.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" asChild>
            <Link href="/crm/integrations">Integrations</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/command-center">Command Center</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Open pipeline</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatDealAmount(pipeline.open)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Weighted forecast</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatDealAmount(pipeline.weighted)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Closed won</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatDealAmount(pipeline.won)}</CardContent>
        </Card>
      </div>

      <Tabs defaultValue="contacts">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
          <TabsTrigger value="deals">Deals</TabsTrigger>
        </TabsList>

        <TabsContent value="contacts" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-3">
            <Input type="search" placeholder="Search contacts" value={query} onChange={(event) => setQuery(event.target.value)} />
            <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
              <Input placeholder="Name" value={contactForm.name} onChange={(event) => setContactForm({ ...contactForm, name: event.target.value })} />
              <Input placeholder="Email" type="email" value={contactForm.email} onChange={(event) => setContactForm({ ...contactForm, email: event.target.value })} />
              <Input placeholder="Phone" value={contactForm.phone} onChange={(event) => setContactForm({ ...contactForm, phone: event.target.value })} />
              <Input placeholder="Title" value={contactForm.title} onChange={(event) => setContactForm({ ...contactForm, title: event.target.value })} />
              <Input placeholder="Owner" value={contactForm.owner} onChange={(event) => setContactForm({ ...contactForm, owner: event.target.value })} />
              <Input placeholder="Lead source" value={contactForm.leadSource} onChange={(event) => setContactForm({ ...contactForm, leadSource: event.target.value })} />
              <Input placeholder="Tags, comma separated" value={contactForm.tags} onChange={(event) => setContactForm({ ...contactForm, tags: event.target.value })} />
              <Select value={contactForm.lifecycleStage} onValueChange={(value) => setContactForm({ ...contactForm, lifecycleStage: value as LifecycleStage })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LIFECYCLE_STAGES.map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {stage}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={contactForm.businessId || "none"} onValueChange={(value) => setContactForm({ ...contactForm, businessId: value === "none" ? "" : value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No company</SelectItem>
                  {businesses.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={addContact}>
                <Plus className="mr-2 h-4 w-4" />
                Add contact
              </Button>
            </div>
            <ul className="divide-y rounded-lg border">
              {contacts.map((person) => (
                <li key={person.id} className="flex items-center justify-between gap-2 p-3">
                  <button type="button" className="min-w-0 text-left" onClick={() => setSelectedContact(person.id)}>
                    <p className="truncate font-medium">{person.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[person.email, person.title, person.lifecycleStage ?? "lead"].filter(Boolean).join(" · ")}
                    </p>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (confirm(`Delete ${person.name}?`)) deleteClient(person.id)
                    }}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 rounded-lg border p-4">
            {contact ? (
              <>
                <h2 className="text-lg font-semibold">{contact.name}</h2>
                <div className="space-y-2">
                  <Label>Lifecycle</Label>
                  <Select
                    value={contact.lifecycleStage ?? "lead"}
                    onValueChange={(value) => updateClient(contact.id, { lifecycleStage: value as LifecycleStage })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LIFECYCLE_STAGES.map((stage) => (
                        <SelectItem key={stage} value={stage}>
                          {stage}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  placeholder="Notes"
                  defaultValue={contact.notes ?? ""}
                  onBlur={(event) => updateClient(contact.id, { notes: event.target.value })}
                />
                <CrmActivityPanel
                  name={contact.name}
                  activities={contact.activities ?? []}
                  onAdd={(activity) => updateClient(contact.id, { activities: [...(contact.activities ?? []), activity] })}
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Select a contact to edit lifecycle, notes, and activity.</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="companies" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <ul className="divide-y rounded-lg border">
            {companies.map((item) => (
              <li key={item.id}>
                <button type="button" className="w-full p-3 text-left hover:bg-muted/50" onClick={() => setSelectedCompany(item.id)}>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[item.industry, item.domain || item.website, item.status].filter(Boolean).join(" · ")}
                  </p>
                </button>
              </li>
            ))}
          </ul>
          <div className="space-y-4">
            {company ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>{company.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>Industry: {company.industry || "—"}</p>
                    <p>Domain: {company.domain || company.website || "—"}</p>
                    <p>Size: {company.size || "—"}</p>
                    <p>MRR: {company.mrr != null ? formatDealAmount(company.mrr) : "—"}</p>
                    <p>ARR: {company.arr != null ? formatDealAmount(company.arr) : "—"}</p>
                    <p>Status: {company.status}</p>
                    <p>Contacts: {clients.filter((person) => person.businessId === company.id).length}</p>
                    <p>Deals: {deals.filter((deal) => deal.companyId === company.id).length}</p>
                    <p>Projects: {projects.filter((project) => project.businessId === company.id).length}</p>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/businesses/${company.id}`}>Open workspace</Link>
                    </Button>
                  </CardContent>
                </Card>
                <EntityFiles entityType="company" entityId={company.id} />
                <EntityCms entityType="company" entityId={company.id} />
                <CrmActivityPanel
                  name={company.name}
                  activities={company.activities ?? []}
                  followupType="deal"
                  onAdd={(activity) =>
                    updateBusiness(company.id, { activities: [...(company.activities ?? []), activity] })
                  }
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Select a company to see linked records, files, and pages.</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="deals" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant={view === "board" ? "secondary" : "outline"} onClick={() => setView("board")}>
              Board
            </Button>
            <Button variant={view === "list" ? "secondary" : "outline"} onClick={() => setView("list")}>
              List
            </Button>
            <Button onClick={() => setCreateDeal(true)}>New deal</Button>
          </div>
          {view === "board" ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {DEAL_STAGES.map((stage) => (
                <div key={stage.value} className="w-64 shrink-0 rounded-lg border bg-muted/30 p-2">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-sm font-semibold">{stage.label}</p>
                    <Badge variant="secondary">{scopedDeals.filter((deal) => deal.stage === stage.value).length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {scopedDeals
                      .filter((deal) => deal.stage === stage.value)
                      .map((deal) => (
                        <div key={deal.id} className="rounded-md border bg-background p-2 text-sm">
                          <Link href={`/deals/${deal.id}`} className="font-medium hover:underline">
                            {deal.name}
                          </Link>
                          <p>{formatDealAmount(deal.amount, deal.currency)}</p>
                          <p className="text-xs text-muted-foreground">
                            {Math.round(dealProbability(deal) * 100)}% · {deal.closeDate || "no close date"}
                          </p>
                          <Select value={deal.stage} onValueChange={(value) => void updateDeal(deal.id, { stage: value as DealStage })}>
                            <SelectTrigger className="mt-2 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {DEAL_STAGES.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          ) : scopedDeals.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No deals in this workspace yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {scopedDeals.map((deal) => (
                <li key={deal.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <Link href={`/deals/${deal.id}`} className="font-medium hover:underline">
                    {deal.name}
                  </Link>
                  <span>{formatDealAmount(deal.amount, deal.currency)}</span>
                  <span>{DEAL_STAGES.find((stage) => stage.value === deal.stage)?.label}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
      <DealCreateDialog open={createDeal} onOpenChange={setCreateDeal} />
    </div>
  )
}
