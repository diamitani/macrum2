"use client"

import { DndContext, type DragEndEvent, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core"
import { format } from "date-fns"
import { Bot, CalendarDays, ListTree } from "lucide-react"
import { AddRow, useOpenTask } from "@/components/tasks/fields"
import { useAgents } from "@/context/agent-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { STATUSES, byDueThenPriority, dueBucket, taskTree } from "@/lib/tasks"
import { cn } from "@/lib/utils"

function BoardCard({ task, parts, showProject }: { task: Task; parts: Task[]; showProject: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id })
  const { agents } = useAgents()
  const { getProject } = useProjects()
  const openTask = useOpenTask()
  const agent = agents.find((a) => a.id === task.agentId)
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      onClick={() => openTask(task.id)}
      onKeyDown={(e) => e.key === "Enter" && openTask(task.id)}
      className={cn(
        "cursor-pointer select-none rounded-md border bg-background p-3 text-left text-sm hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDragging && "relative z-10 cursor-grabbing shadow-lg",
      )}
    >
      <p className={cn("font-medium leading-snug", task.status === "completed" && "text-muted-foreground line-through")}>{task.title}</p>
      {showProject && <p className="mt-0.5 truncate text-xs text-muted-foreground">{getProject(task.projectId)?.name}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground empty:hidden">
        {task.priority === "high" && <span className="font-semibold text-red-700 dark:text-red-300">High</span>}
        {task.dueDate && (
          <span className={cn("flex items-center gap-1", dueBucket(task) === "overdue" && "font-semibold text-red-700 dark:text-red-300")}>
            <CalendarDays className="h-3 w-3" aria-hidden />
            {format(new Date(task.dueDate), "MMM d")}
          </span>
        )}
        {parts.length > 0 && (
          <span className="flex items-center gap-1">
            <ListTree className="h-3 w-3" aria-hidden />
            {parts.filter((t) => t.status === "completed").length}/{parts.length}
            <span className="sr-only">sub-tasks done</span>
          </span>
        )}
        {agent && (
          <span className="flex items-center gap-1">
            <Bot className="h-3 w-3" aria-hidden />
            {agent.name}
          </span>
        )}
      </div>
    </div>
  )
}

function Column({ status, label, count, children }: { status: string; label: string; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      className={cn("flex min-h-[20rem] w-64 shrink-0 flex-col lg:w-auto lg:min-w-0 lg:flex-1 lg:shrink gap-2 rounded-lg bg-muted/60 p-2", isOver && "ring-2 ring-blue-600")}
    >
      <h3 className="px-1 py-1 text-sm font-semibold">
        {label} <span className="ml-1 font-normal text-muted-foreground">{count}</span>
      </h3>
      {children}
    </section>
  )
}

/** Top-level tasks by status. Drag to change status, click to open. */
export function TaskBoard({ tasks, projectId, showProject }: { tasks: Task[]; projectId?: string; showProject: boolean }) {
  const { tasks: allTasks, updateTask } = useTasks()
  const tree = taskTree(allTasks)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Hold to drag on touch, so a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const status = STATUSES.find((s) => s.value === over?.id)?.value
    const task = tasks.find((t) => t.id === active.id)
    if (status && task && task.status !== status) void updateTask(task.id, { status }, true)
  }
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STATUSES.map(({ value, label }) => {
          const own = tasks.filter((t) => t.status === value).sort(byDueThenPriority)
          return (
            <Column key={value} status={value} label={label} count={own.length}>
              {own.map((task) => (
                <BoardCard key={task.id} task={task} parts={tree.childrenOf(task.id)} showProject={showProject} />
              ))}
              {projectId && value !== "completed" && <AddRow label="Add a task" preset={{ projectId, status: value }} className="px-1" />}
            </Column>
          )
        })}
      </div>
    </DndContext>
  )
}
