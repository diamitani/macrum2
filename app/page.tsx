"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DashboardHeader } from "@/components/dashboard-header"
import { Checkbox } from "@/components/ui/checkbox"
import { HealthBadge } from "@/components/health-badge"
import { currentHealth, needsAttention } from "@/lib/health"
import { byDueThenPriority, dueBucket } from "@/lib/tasks"
import { Plus } from "lucide-react"
import Link from "next/link"
import {
  SIDES,
  isOverdue,
  newCompanyHref,
  sideOf,
  type CompanyStatus,
  type Side,
} from "@/lib/sides"
import { cn } from "@/lib/utils"
import { useBusinesses, type Business } from "@/context/business-context"
import { useProjects, type Project } from "@/context/project-context"
import { useOpenTask } from "@/components/tasks/fields"
import { useTasks } from "@/context/task-context"
import { useAgents } from "@/context/agent-context"
import { useFeatures } from "@/context/features-context"
import { GetStarted } from "@/components/get-started"
import { DailyBriefing } from "@/components/ai/daily-briefing"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"

export default function DashboardPage() {
  const { businesses } = useBusinesses()
  const { projects } = useProjects()
  const { tasks, updateTask } = useTasks()
  const openTask = useOpenTask()
  const { ai } = useFeatures()
  const { agents, waiting } = useAgents()
  const { prefs, dashboardVisible } = useWorkspacePrefs()

  if (businesses.length === 0) return <GetStarted />

  // Calculate statistics
  const totalProjects = projects.length
  const activeProjects = projects.filter((p) => p.status === "in-progress").length
  const completedProjects = projects.filter((p) => p.status === "completed").length

  // Daily briefing inputs: overdue + due-today tasks, and pipeline movement
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const openTasks = tasks.filter((t) => t.status !== "completed")
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  const overdueTasks = openTasks
    .filter((t) => t.dueDate && new Date(t.dueDate) < today)
    .map((t) => ({
      title: t.title,
      dueDate: t.dueDate,
      projectName: projects.find((p) => p.id === t.projectId)?.name,
    }))
  const dueTodayTasks = openTasks
    .filter((t) => t.dueDate && isSameDay(new Date(t.dueDate), today))
    .map((t) => ({
      title: t.title,
      dueDate: t.dueDate,
      projectName: projects.find((p) => p.id === t.projectId)?.name,
    }))
  const pipeline = {
    totalProjects,
    planning: projects.filter((p) => p.status === "planning").length,
    inProgress: activeProjects,
    inReview: projects.filter((p) => p.status === "in-review").length,
    completed: completedProjects,
    overdueCount: overdueTasks.length,
  }

  const dueNow = tasks.filter((t) => ["overdue", "today"].includes(dueBucket(t))).sort(byDueThenPriority)
  const attention = projects.filter(needsAttention)

  return (
    <div className="space-y-6">
      <DashboardHeader />

      {prefs.dashboardOrder.map((widget) => {
        if (!dashboardVisible(widget)) return null
        if (widget === "approvals") {
          if (waiting.length === 0) return null
          return (
            <div key={widget} className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/50 p-4">
              <p className="min-w-52 flex-1 text-sm">
                <span className="font-semibold">
                  {waiting.length} finished {waiting.length === 1 ? "piece" : "pieces"} of work{" "}
                  {waiting.length === 1 ? "needs" : "need"} your approval.
                </span>{" "}
                Latest: {waiting[0].title}, by {agents.find((a) => a.id === waiting[0].agentId)?.name ?? "a removed agent"}.
              </p>
              <Button asChild size="sm">
                <Link href="/agents">Review work</Link>
              </Button>
            </div>
          )
        }
        if (widget === "portfolio" || widget === "clients") {
          const side = widget === "portfolio" ? "portfolio" : "client"
          if (!dashboardVisible(widget)) return null
          return (
            <div key={widget} className="grid gap-6 lg:grid-cols-2">
              <SidePanel side={side} businesses={businesses} projects={projects} />
            </div>
          )
        }
        if (widget === "todos") {
          return (
            <Card key={widget}>
              <CardHeader>
                <CardTitle>To do today</CardTitle>
                <CardDescription>Late tasks first, then what is due today</CardDescription>
              </CardHeader>
              <CardContent>
                {dueNow.length > 0 ? (
                  <ul className="divide-y">
                    {dueNow.slice(0, TOP_ROWS).map((task) => (
                      <li key={task.id} className="flex items-center gap-3 py-2">
                        <Checkbox
                          checked={false}
                          onCheckedChange={() => updateTask(task.id, { status: "completed" })}
                          aria-label={`Done: ${task.title}`}
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate rounded text-left font-medium hover:underline"
                            onClick={() => openTask(task.id)}
                          >
                            {task.title}
                          </button>
                          <Link
                            href={`/projects/${task.projectId}`}
                            className="text-xs text-muted-foreground hover:underline"
                          >
                            {projects.find((p) => p.id === task.projectId)?.name}
                          </Link>
                        </div>
                        {dueBucket(task) === "overdue" && <span className="text-sm text-destructive">Late</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-4 text-sm text-muted-foreground">Nothing due today.</p>
                )}
                <Button asChild variant="link" className="mt-2 h-auto p-0">
                  <Link href="/tasks">All tasks{dueNow.length > TOP_ROWS && ` (${dueNow.length - TOP_ROWS} more due)`}</Link>
                </Button>
              </CardContent>
            </Card>
          )
        }
        if (widget === "attention") {
          return (
            <Card key={widget}>
              <CardHeader>
                <CardTitle>Projects that need attention</CardTitle>
                <CardDescription>At risk, off track, or past the due date</CardDescription>
              </CardHeader>
              <CardContent>
                {attention.length > 0 ? (
                  <ul className="divide-y">
                    {attention.slice(0, TOP_ROWS).map((project) => (
                      <li key={project.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <Link href={`/projects/${project.id}`} className="font-medium hover:underline">
                            {project.name}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            {project.updates?.[0]?.note || businesses.find((b) => b.id === project.businessId)?.name}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {isOverdue(project) && <span className="text-sm text-destructive">Late</span>}
                          <HealthBadge health={currentHealth(project)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-4 text-sm text-muted-foreground">
                    Nothing flagged. Post an update on a project to track how it is going.
                  </p>
                )}
                {attention.length > TOP_ROWS && (
                  <p className="mt-2 text-sm text-muted-foreground">And {attention.length - TOP_ROWS} more</p>
                )}
              </CardContent>
            </Card>
          )
        }
        if (widget === "briefing" && ai) {
          return <DailyBriefing key={widget} input={{ overdue: overdueTasks, dueToday: dueTodayTasks, pipeline }} />
        }
        return null
      })}
    </div>
  )
}

const TOP_COMPANIES = 6
const TOP_ROWS = 6

/** One half of the dashboard. Both halves show the same things. */
function SidePanel({ side, businesses, projects }: { side: Side; businesses: Business[]; projects: Project[] }) {
  const info = SIDES[side]
  const companies = businesses.filter((b) => sideOf(b) === side)
  const rows = companies
    .map((company) => {
      const own = projects.filter((p) => p.businessId === company.id)
      const open = own.filter((p) => p.status !== "completed")
      const lastTouched = own.reduce((latest, p) => (p.updatedAt > latest ? p.updatedAt : latest), "")
      return { company, open: open.length, overdue: open.filter(isOverdue).length, lastTouched }
    })
    .sort((a, b) => b.overdue - a.overdue || b.lastTouched.localeCompare(a.lastTouched))
  const openTotal = rows.reduce((sum, row) => sum + row.open, 0)
  const overdueTotal = rows.reduce((sum, row) => sum + row.overdue, 0)
  const statuses = Object.keys(info.statuses) as CompanyStatus[]

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <span className={cn("h-3 w-3 rounded-full", info.accent)} />
            {info.label}
          </CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href={newCompanyHref(side)}>
              <Plus className="mr-1 h-4 w-4" />
              Add {info.singular}
            </Link>
          </Button>
        </div>
        <CardDescription>
          {companies.length} {companies.length === 1 ? "company" : "companies"}, {openTotal} open{" "}
          {openTotal === 1 ? "project" : "projects"}
          {overdueTotal > 0 && <span className="font-medium text-destructive">, {overdueTotal} overdue</span>}
        </CardDescription>
        <div className="flex flex-wrap gap-2 pt-1">
          {statuses.map((status) => (
            <Badge key={status} variant="secondary">
              {companies.filter((c) => c.status === status).length} {info.statuses[status].toLowerCase()}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {rows.length > 0 ? (
          <ul className="flex-1 divide-y">
            {rows.slice(0, TOP_COMPANIES).map(({ company, open, overdue }) => (
              <li key={company.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link href={`/businesses/${company.id}`} className="font-medium hover:underline">
                    {company.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {[info.statuses[company.status], company.group].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className={cn("shrink-0 text-sm", overdue > 0 ? "text-destructive" : "text-muted-foreground")}>
                  {overdue > 0 ? `${overdue} overdue` : `${open} open`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex-1 py-6 text-center text-sm text-muted-foreground">Nothing here yet.</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button asChild variant="outline">
            <Link href={info.listHref}>All companies</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={info.projectsHref}>All projects</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
