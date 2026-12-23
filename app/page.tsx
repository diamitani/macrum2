"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DashboardHeader } from "@/components/dashboard-header"
import { AlertCircle, Plus } from "lucide-react"
import Link from "next/link"
import {
  SIDES,
  SIDE_KEYS,
  isOverdue,
  newCompanyHref,
  sideOf,
  type CompanyStatus,
  type Side,
} from "@/lib/sides"
import { cn } from "@/lib/utils"
import { useBusinesses, type Business } from "@/context/business-context"
import { useProjects, type Project } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { DailyBriefing } from "@/components/ai/daily-briefing"
import { formatDistanceToNow } from "date-fns"

export default function DashboardPage() {
  const { businesses, isLoading: businessesLoading } = useBusinesses()
  const { projects, isLoading: projectsLoading } = useProjects()
  const { tasks, isLoading: tasksLoading } = useTasks()
  const [mounted, setMounted] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const router = useRouter()

  useEffect(() => {
    setMounted(true)
    const authStatus = localStorage.getItem("macrum_auth")
    if (authStatus === "true") {
      setIsAuthenticated(true)
    } else {
      router.push("/marketing")
    }
  }, [router])

  if (!mounted || !isAuthenticated || businessesLoading || projectsLoading || tasksLoading) {
    return <DashboardSkeleton />
  }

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

  // Get overdue projects
  const overdueProjects = projects.filter(isOverdue)

  return (
    <div className="space-y-6">
      <DashboardHeader />

      <div className="grid gap-6 lg:grid-cols-2">
        {SIDE_KEYS.map((side) => (
          <SidePanel key={side} side={side} businesses={businesses} projects={projects} />
        ))}
      </div>

      <DailyBriefing input={{ overdue: overdueTasks, dueToday: dueTodayTasks, pipeline }} />

      {/* Overdue Projects Alert */}
      {overdueProjects.length > 0 && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Overdue Projects
            </CardTitle>
            <CardDescription>
              {overdueProjects.length} project{overdueProjects.length > 1 ? "s" : ""} past due date
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {overdueProjects.slice(0, 3).map((project) => (
                <div key={project.id} className="flex items-center justify-between">
                  <Link href={`/projects/${project.id}`} className="font-medium hover:underline">
                    {project.name}
                  </Link>
                  <span className="text-sm text-destructive">
                    Due {formatDistanceToNow(new Date(project.dueDate), { addSuffix: true })}
                  </span>
                </div>
              ))}
              {overdueProjects.length > 3 && (
                <p className="text-sm text-muted-foreground">And {overdueProjects.length - 3} more...</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

const TOP_COMPANIES = 6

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
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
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

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="h-8 w-48 bg-muted rounded animate-pulse" />
          <div className="h-4 w-64 bg-muted rounded animate-pulse mt-2" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <div className="h-4 w-24 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="h-8 w-16 bg-muted rounded animate-pulse" />
              <div className="h-3 w-20 bg-muted rounded animate-pulse mt-1" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="h-6 w-32 bg-muted rounded animate-pulse" />
          <div className="h-4 w-48 bg-muted rounded animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="h-32 w-full bg-muted rounded animate-pulse" />
        </CardContent>
      </Card>
    </div>
  )
}
