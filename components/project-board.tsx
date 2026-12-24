"use client"

import Link from "next/link"
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { Badge } from "@/components/ui/badge"
import { HealthBadge } from "@/components/health-badge"
import { ProjectActions } from "@/components/project-actions"
import { useBusinesses } from "@/context/business-context"
import { useProjects, type Project } from "@/context/project-context"
import { currentHealth } from "@/lib/health"
import { isOverdue, parseDate } from "@/lib/sides"
import { cn } from "@/lib/utils"

const COLUMNS: { value: Project["status"]; label: string }[] = [
  { value: "planning", label: "Planning" },
  { value: "in-progress", label: "In progress" },
  { value: "in-review", label: "In review" },
  { value: "completed", label: "Completed" },
]

/** Projects by stage. Drag a card to change its stage. */
export function ProjectBoard({ projects }: { projects: Project[] }) {
  const { updateProject } = useProjects()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Hold to drag on touch, so a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  )

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const project = projects.find((p) => p.id === active.id)
    const status = over?.id as Project["status"] | undefined
    if (project && status && project.status !== status) updateProject(project.id, { status })
  }

  return (
    <DndContext id="project-board" sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="grid auto-cols-[minmax(16rem,1fr)] grid-flow-col gap-4 overflow-x-auto pb-4">
        {COLUMNS.map((column) => (
          <Column key={column.value} {...column} projects={projects.filter((p) => p.status === column.value)} />
        ))}
      </div>
    </DndContext>
  )
}

function Column({ value, label, projects }: { value: Project["status"]; label: string; projects: Project[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: value })
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className={cn("min-h-[24rem] rounded-lg border bg-muted/40 transition-colors", isOver && "bg-primary/10")}
    >
      <h3 className="flex items-center gap-2 border-b px-3 py-3 text-sm font-semibold">
        {label}
        <Badge variant="secondary">{projects.length}</Badge>
      </h3>
      <div className="flex flex-col gap-2 p-2">
        {projects.map((project) => (
          <BoardCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  )
}

function BoardCard({ project }: { project: Project }) {
  const { getBusiness } = useBusinesses()
  const { deleteProject } = useProjects()
  const { listeners, setNodeRef, transform, isDragging } = useDraggable({ id: project.id })
  const due = parseDate(project.dueDate)

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={cn(
        "cursor-grab rounded-md border bg-card p-3 shadow-sm",
        isDragging && "relative z-10 cursor-grabbing shadow-lg",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/projects/${project.id}`}
            draggable={false}
            className="break-words text-sm font-medium hover:underline"
          >
            {project.name}
          </Link>
          <p className="truncate text-xs text-muted-foreground">{getBusiness(project.businessId)?.name ?? "No company"}</p>
        </div>
        <ProjectActions project={project} onDelete={() => void deleteProject(project.id)} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground empty:hidden">
        <HealthBadge health={currentHealth(project)} />
        {project.priority === "high" && <Badge variant="destructive">High</Badge>}
        {due && (
          <span className={cn(isOverdue(project) && "font-medium text-destructive")}>
            Due {due.toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  )
}
