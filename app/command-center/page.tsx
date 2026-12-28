"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBusinesses } from "@/context/business-context"
import { useClientContext } from "@/context/client-context"
import { useDeals } from "@/context/deal-context"
import { useProjects } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { isOpenDeal, weightedDealValue } from "@/lib/crm"
import { formatDealAmount } from "@/types/deal"
import { Button } from "@/components/ui/button"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"

export default function CommandCenterPage() {
  const { businesses } = useBusinesses()
  const { clients } = useClientContext()
  const { deals } = useDeals()
  const { projects } = useProjects()
  const { tasks } = useTasks()
  const [workspace, setWorkspace] = useState("all")
  const { prefs, commandVisible, setCustomizeOpen } = useWorkspacePrefs()

  const scopedBusinesses = workspace === "all" ? businesses : businesses.filter((item) => item.id === workspace)
  const ids = new Set(scopedBusinesses.map((item) => item.id))
  const scopedDeals = deals.filter((deal) => workspace === "all" || (deal.companyId && ids.has(deal.companyId)))
  const scopedProjects = projects.filter((project) => workspace === "all" || ids.has(project.businessId))
  const scopedTasks = tasks.filter((task) => {
    const project = projects.find((item) => item.id === task.projectId)
    return workspace === "all" || (project && ids.has(project.businessId))
  })

  const today = new Date().toISOString().slice(0, 10)
  const overdueTasks = scopedTasks.filter((task) => task.status !== "completed" && task.dueDate && task.dueDate.slice(0, 10) < today)
  const followUps = [
    ...clients.flatMap((person) =>
      (person.activities ?? [])
        .filter((activity) => activity.dueAt && activity.dueAt < today)
        .map((activity) => ({ id: activity.id, label: `${person.name}: ${activity.text}`, href: "/crm" })),
    ),
    ...scopedBusinesses.flatMap((company) =>
      (company.activities ?? [])
        .filter((activity) => activity.dueAt && activity.dueAt < today)
        .map((activity) => ({ id: activity.id, label: `${company.name}: ${activity.text}`, href: `/businesses/${company.id}` })),
    ),
  ]

  const kpis = useMemo(() => {
    const open = scopedDeals.filter((deal) => isOpenDeal(deal.stage))
    return {
      pipeline: open.reduce((sum, deal) => sum + (deal.amount || 0), 0),
      weighted: scopedDeals.reduce((sum, deal) => sum + weightedDealValue(deal), 0),
      won: scopedDeals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + (deal.amount || 0), 0),
      activeDeals: open.length,
      overdue: overdueTasks.length + followUps.length,
      projects: scopedProjects.filter((project) => project.status !== "completed").length,
    }
  }, [followUps.length, overdueTasks.length, scopedDeals, scopedProjects])

  const feed = [
    ...scopedDeals.map((deal) => ({
      id: `deal-${deal.id}`,
      at: deal.updatedAt,
      text: `Deal ${deal.name} · ${deal.stage}`,
      href: `/deals/${deal.id}`,
    })),
    ...scopedProjects.map((project) => ({
      id: `project-${project.id}`,
      at: project.updatedAt,
      text: `Project ${project.name}`,
      href: `/projects/${project.id}`,
    })),
    ...clients
      .filter((person) => workspace === "all" || person.businessId === workspace)
      .flatMap((person) =>
        (person.activities ?? []).map((activity) => ({
          id: activity.id,
          at: activity.createdAt,
          text: `${person.name}: ${activity.type} · ${activity.text}`,
          href: "/crm",
        })),
      ),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 20)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
          <p className="text-muted-foreground">Every workspace, pipeline, and overdue follow-up on one screen.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={workspace} onValueChange={setWorkspace}>
            <SelectTrigger className="w-[220px]" aria-label="Filter workspaces">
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
          <Button variant="outline" size="sm" onClick={() => setCustomizeOpen(true)}>
            Customize workspace
          </Button>
        </div>
      </div>

      {prefs.commandOrder.map((widget) => {
        if (!commandVisible(widget)) return null
        if (widget === "kpis" || widget === "pipeline") {
          const cards =
            widget === "pipeline"
              ? [
                  ["Open pipeline", formatDealAmount(kpis.pipeline)],
                  ["Weighted forecast", formatDealAmount(kpis.weighted)],
                  ["Closed won", formatDealAmount(kpis.won)],
                ]
              : [
                  ["Active deals", String(kpis.activeDeals)],
                  ["Overdue tasks and follow-ups", String(kpis.overdue)],
                  ["Active projects", String(kpis.projects)],
                ]
          return (
            <div key={widget} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {cards.map(([label, value]) => (
                <Card key={label}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{label}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-2xl font-bold">{value}</CardContent>
                </Card>
              ))}
            </div>
          )
        }
        if (widget === "workspaces") {
          return (
            <Card key={widget}>
              <CardHeader>
                <CardTitle>Workspaces</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {scopedBusinesses.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No companies yet.</p>
                ) : (
                  scopedBusinesses.map((company) => {
                    const companyDeals = deals.filter((deal) => deal.companyId === company.id && isOpenDeal(deal.stage))
                    return (
                      <div key={company.id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                        <div>
                          <Link href={`/businesses/${company.id}`} className="font-medium hover:underline">
                            {company.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {companyDeals.length} open deals · {formatDealAmount(companyDeals.reduce((sum, deal) => sum + deal.amount, 0))}
                          </p>
                        </div>
                        <Link href="/crm" className="text-xs underline" onClick={() => setWorkspace(company.id)}>
                          Open CRM
                        </Link>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          )
        }
        return (
          <Card key={widget}>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {feed.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                feed.map((item) => (
                  <Link key={item.id} href={item.href} className="block rounded-md border p-3 text-sm hover:bg-muted/40">
                    <p>{item.text}</p>
                    <p className="text-xs text-muted-foreground">{new Date(item.at).toLocaleString()}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
