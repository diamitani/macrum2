"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { notFound, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { useFeatures } from "@/context/features-context"
import { TaskWorkspace } from "@/components/tasks/task-workspace"
import { ExpenseList } from "@/components/expense-list"
import { EntityCms } from "@/components/entity-cms"
import { EntityFiles } from "@/components/entity-files"
import { DeleteProjectButton } from "@/components/delete-project-button"
import { ChevronRight, Pencil, Sparkles } from "lucide-react"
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

export default function ProjectPage() {
  const params = useParams()
  const id = params.id as string
  const { getProject, updateProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const [editOpen, setEditOpen] = useState(false)
  const { ai } = useFeatures()
  const [breakdownOpen, setBreakdownOpen] = useState(false)
  const { tasks } = useTasks()
  const { clients } = useClientContext()
  // After Delete, keep showing the project until the next page opens.
  const last = useRef<Project | undefined>(undefined)
  const project = getProject(id) ?? last.current
  last.current = project

  if (!project) return notFound()

  const progress = projectProgress(project, tasks)
  const due = parseDate(project.dueDate)

  // Get business data if available
  const business = project.businessId ? getBusiness(project.businessId) : null

  const people = business ? clients.filter((person) => person.businessId === business.id) : []
  const latest = project.updates?.[0]

  const side = business && SIDES[sideOf(business)]
  const select =
    "h-8 cursor-pointer rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Where this project sits" className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <Link href={side?.listHref ?? "/projects"} className="hover:text-foreground hover:underline">
            {side?.label ?? "All projects"}
          </Link>
          {business && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              <Link href={`/businesses/${business.id}`} className="hover:text-foreground hover:underline">
                {business.name}
              </Link>
            </>
          )}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit or move
          </Button>
          <DeleteProjectButton projectId={project.id} businessId={project.businessId} variant="ghost" />
          <ProjectEditDialog project={project} open={editOpen} onOpenChange={setEditOpen} />
        </div>
      </div>

      <div>
        <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
        {project.description && <p className="mt-2 max-w-prose whitespace-pre-wrap text-muted-foreground">{project.description}</p>}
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
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y py-3 text-sm">
        <label className="flex items-center gap-2 text-muted-foreground">
          Stage
          <select
            value={project.status}
            onChange={(e) => updateProject(project.id, { status: e.target.value as Project["status"] })}
            className={`${select} text-foreground`}
          >
            <option value="planning">Planning</option>
            <option value="in-progress">In progress</option>
            <option value="in-review">In review</option>
            <option value="completed">Completed</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-muted-foreground">
          Priority
          <select
            value={project.priority}
            onChange={(e) => updateProject(project.id, { priority: e.target.value as Project["priority"] })}
            className={`${select} text-foreground`}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <HealthBadge health={currentHealth(project)} />
        <span>
          <span className="text-muted-foreground">Due </span>
          {due ? `${due.toLocaleDateString()} (${formatDistanceToNow(due, { addSuffix: true })})` : "not set"}
        </span>
        <span className="flex min-w-[12rem] flex-1 items-center gap-3">
          <Progress value={progress.percent} className="h-2 max-w-[14rem]" aria-label="Tasks done" />
          <span className="whitespace-nowrap">
            {progress.done} of {progress.total} tasks done
          </span>
        </span>
      </div>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList className="flex h-auto w-full flex-wrap">
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="updates">Updates</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
          <TabsTrigger value="pages">Pages</TabsTrigger>
        </TabsList>
        <TabsContent value="tasks" className="mt-6">
          {ai && (
            <Button variant="outline" size="sm" className="mb-4" onClick={() => setBreakdownOpen(true)}>
              <Sparkles className="mr-2 h-4 w-4" />
              Break down into tasks
            </Button>
          )}
          <TaskWorkspace projectId={project.id} />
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
        <TabsContent value="files" className="mt-6">
          <EntityFiles entityType="project" entityId={project.id} />
        </TabsContent>
        <TabsContent value="pages" className="mt-6">
          <EntityCms entityType="project" entityId={project.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
