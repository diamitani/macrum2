"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { notFound, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { TaskList } from "@/components/task-list"
import { ExpenseList } from "@/components/expense-list"
import { AssetManager } from "@/components/asset-manager"
import { DeleteProjectButton } from "@/components/delete-project-button"
import { ArrowLeft, CalendarClock, Pencil, Sparkles } from "lucide-react"
import { HealthBadge } from "@/components/health-badge"
import { ProjectUpdates } from "@/components/project-updates"
import { currentHealth } from "@/lib/health"
import { useClientContext } from "@/context/client-context"
import { ProjectEditDialog } from "@/components/project-edit-dialog"
import { SIDES, parseDate, projectProgress, sideOf } from "@/lib/sides"
import { useProjects, type Project } from "@/context/project-context"
import { useBusinesses } from "@/context/business-context"
import { useTasks } from "@/context/task-context"
import { TaskBreakdownDialog } from "@/components/ai/task-breakdown-dialog"
import { formatDistanceToNow } from "date-fns"
import { Skeleton } from "@/components/ui/skeleton"

export default function ProjectPage() {
  const params = useParams()
  const id = params.id as string
  const { getProject, isLoading: projectsLoading } = useProjects()
  const { getBusiness } = useBusinesses()
  const [isLoading, setIsLoading] = useState(true)
  const [project, setProject] = useState<Project | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [breakdownOpen, setBreakdownOpen] = useState(false)
  const { tasks } = useTasks()
  const { clients } = useClientContext()

  // Effect to handle project loading with retry logic
  useEffect(() => {
    const loadProject = () => {
      const foundProject = getProject(id)
      if (foundProject) {
        setProject(foundProject)
        setIsLoading(false)
      } else if (!projectsLoading) {
        // If projects are loaded but project not found, show not found
        setIsLoading(false)
      }
      // If projects are still loading, keep waiting
    }

    loadProject()

    // Retry loading after a short delay in case the project was just created
    const retryTimeout = setTimeout(loadProject, 500)

    return () => clearTimeout(retryTimeout)
  }, [id, getProject, projectsLoading])

  // Show loading state
  if (isLoading || projectsLoading) {
    return <ProjectDetailSkeleton />
  }

  // Show not found state
  if (!project) {
    return notFound()
  }

  const progress = projectProgress(project, tasks)
  const start = parseDate(project.startDate)
  const due = parseDate(project.dueDate)

  // Get business data if available
  const business = project.businessId ? getBusiness(project.businessId) : null

  const people = business ? clients.filter((person) => person.businessId === business.id) : []
  const latest = project.updates?.[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Link href={business ? `/businesses/${project.businessId}` : "/projects"}>
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to {business ? business.name : "Projects"}
            </Button>
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HealthBadge health={currentHealth(project)} />
          <Badge
            variant={
              project.status === "in-progress"
                ? "default"
                : project.status === "in-review"
                  ? "secondary"
                  : project.status === "planning"
                    ? "outline"
                    : project.status === "completed"
                      ? "secondary"
                      : "default"
            }
          >
            {project.status.replace("-", " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
          </Badge>
          <Badge
            variant={
              project.priority === "high" ? "destructive" : project.priority === "medium" ? "default" : "secondary"
            }
          >
            {project.priority}
          </Badge>
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit or move
          </Button>
          <DeleteProjectButton projectId={project.id} businessId={project.businessId} />
          <ProjectEditDialog project={project} open={editOpen} onOpenChange={setEditOpen} />
        </div>
      </div>

      <div>
        <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
        <p className="mt-2 text-muted-foreground">{project.description}</p>
        {latest?.note && (
          <p className="mt-3 max-w-prose whitespace-pre-wrap text-sm">
            <span className="font-medium">Latest update: </span>
            {latest.note}
          </p>
        )}
        {project.repoUrl && (
          <a href={project.repoUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm underline">
            Open code repository
          </a>
        )}
        <p className="text-xs text-muted-foreground mt-2">
          Created {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
          {project.updatedAt !== project.createdAt &&
            ` • Updated ${formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })}`}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{progress.percent}%</div>
            <Progress value={progress.percent} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {progress.done} of {progress.total} tasks completed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              <div className="text-sm">
                {start && due
                  ? `${start.toLocaleDateString()} - ${due.toLocaleDateString()}`
                  : due
                    ? due.toLocaleDateString()
                    : "No due date"}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {due ? `Due ${formatDistanceToNow(due, { addSuffix: true })}` : "Set one with Edit"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{business ? SIDES[sideOf(business)].label : "Company"}</CardTitle>
          </CardHeader>
          <CardContent>
            {business ? (
              <Link href={`/businesses/${project.businessId}`} className="text-sm hover:underline">
                {business.name}
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">No company. Use Edit to pick one.</span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{progress.total}</div>
            <p className="text-xs text-muted-foreground">{progress.done} completed</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="updates">Updates</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
        </TabsList>
        <TabsContent value="tasks" className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Tasks</h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setBreakdownOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Break down into tasks
              </Button>
            </div>
          </div>
          <TaskList projectId={project.id} />
          <TaskBreakdownDialog
            open={breakdownOpen}
            onOpenChange={setBreakdownOpen}
            brief={`${project.name}. ${project.description || ""}`.trim()}
            projectId={project.id}
            projectContext={`Status: ${project.status}; Priority: ${project.priority}; Due: ${project.dueDate || "not set"}. Existing tasks: ${tasks
              .filter((t) => t.projectId === project.id)
              .map((t) => t.title)
              .join("; ") || "none"}`}
          />
        </TabsContent>
        <TabsContent value="updates" className="mt-6">
          <ProjectUpdates project={project} />
        </TabsContent>
        <TabsContent value="expenses" className="mt-6">
          <ExpenseList projectId={project.id} />
        </TabsContent>
        <TabsContent value="files" className="mt-6">
          <AssetManager projectId={project.id} />
        </TabsContent>
        <TabsContent value="people" className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold">People{business ? ` at ${business.name}` : ""}</h2>
            <Button asChild variant="outline">
              <Link href={business ? `/contacts/new?businessId=${business.id}` : "/contacts/new"}>Add person</Link>
            </Button>
          </div>
          {people.length > 0 ? (
            <ul className="divide-y rounded-lg border">
              {people.map((person) => (
                <li key={person.id} className="p-4">
                  <Link href={`/contacts/${person.id}`} className="font-medium hover:underline">
                    {person.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">{person.email}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nobody linked to this company yet.</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ProjectDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>

      <div>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-2 h-4 w-full max-w-xl" />
        <Skeleton className="mt-2 h-3 w-48" />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-2 w-full mt-2" />
              <Skeleton className="h-3 w-32 mt-1" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  )
}
