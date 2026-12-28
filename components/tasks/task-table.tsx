"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight, Plus, Repeat } from "lucide-react"
import { AddRow, DueField, PriorityField, StatusField, WhoField, useOpenTask } from "@/components/tasks/fields"
import { NpaoLetter } from "@/components/npao/npao-fields"
import { Checkbox } from "@/components/ui/checkbox"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { byDueThenPriority, taskTree } from "@/lib/tasks"
import { cn } from "@/lib/utils"

export interface TaskGroup {
  key: string
  label: string
  /** Drawn in red. */
  alert?: boolean
  tasks: Task[]
  /** What a task typed into this group starts with. Without it, the group has no add row. */
  preset?: Pick<Task, "projectId"> & Partial<Task>
}

interface TaskTableProps {
  groups: TaskGroup[]
  /** Every task that may be shown. Sub-tasks are looked up here. */
  tasks: Task[]
  /** Show sub-tasks under their parent. Otherwise each task stands alone and names its parent. */
  nested: boolean
  showProject: boolean
}

const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_7.5rem_7rem_6rem_7.5rem] md:items-center md:gap-x-2"

/** Rows you edit in place, with sub-tasks folded under their parent. */
export function TaskTable({ groups, tasks, nested, showProject }: TaskTableProps) {
  const [closedGroups, setClosedGroups] = useState<string[]>(["completed", "done"])
  const [closedTasks, setClosedTasks] = useState<string[]>([])
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const { tasks: allTasks, updateTask } = useTasks()
  const { getProject } = useProjects()
  const openTask = useOpenTask()
  const tree = taskTree(tasks)
  const allTree = taskTree(allTasks)
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])

  const row = (task: Task, depth: number): React.ReactNode => {
    const parts = nested ? [...tree.childrenOf(task.id)].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : []
    const allParts = allTree.childrenOf(task.id)
    const open = !closedTasks.includes(task.id)
    const done = task.status === "completed"
    const parent = !nested && task.parentId ? allTasks.find((t) => t.id === task.parentId) : undefined
    const context = [showProject && depth === 0 && getProject(task.projectId)?.name, parent && `Part of ${parent.title}`]
      .filter(Boolean)
      .join(", ")
    const indent = { paddingLeft: `${depth * 1.5}rem` }
    return (
      <li key={task.id}>
        <div className={cn("group border-b px-1 py-1 hover:bg-muted/50", COLUMNS)}>
          <div className="flex min-w-0 items-center gap-1.5" style={indent}>
            {parts.length > 0 ? (
              <button
                type="button"
                aria-expanded={open}
                aria-label={`Sub-tasks of ${task.title}`}
                className="flex h-7 w-6 shrink-0 items-center justify-center rounded hover:bg-muted"
                onClick={() => setClosedTasks(toggle(closedTasks, task.id))}
              >
                {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            ) : (
              <span className="w-6 shrink-0" />
            )}
            <Checkbox
              checked={done}
              onCheckedChange={(on) => void updateTask(task.id, { status: on === true ? "completed" : "todo" }, true)}
              aria-label={`Done: ${task.title}`}
            />
            <button
              type="button"
              onClick={() => openTask(task.id)}
              className="min-w-0 flex-1 rounded px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground line-through")}>
                {task.title}
              </span>
              {context && <span className="block truncate text-xs text-muted-foreground">{context}</span>}
            </button>
            {task.npao && !done && <NpaoLetter value={task.npao} />}
            {task.repeat && <Repeat className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Repeats" />}
            {allParts.length > 0 && (
              <span className="shrink-0 rounded bg-muted px-1.5 text-xs text-muted-foreground">
                {allParts.filter((t) => t.status === "completed").length}/{allParts.length}
                <span className="sr-only"> sub-tasks done</span>
              </span>
            )}
            {nested && (
              <button
                type="button"
                aria-label={`Add a sub-task to ${task.title}`}
                title="Add a sub-task"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                onClick={() => {
                  setClosedTasks(closedTasks.filter((id) => id !== task.id))
                  setAddingTo(task.id)
                }}
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-1 pl-[3.1rem] md:contents">
            <WhoField task={task} className={cn("w-auto max-w-[8rem] md:w-full md:max-w-none", !task.agentId && "max-md:hidden")} />
            <DueField task={task} className={cn(!task.dueDate && "max-md:hidden md:opacity-60")} />
            <PriorityField task={task} className={cn(task.priority !== "high" && "max-md:hidden")} />
            <StatusField task={task} />
          </div>
        </div>
        {((open && parts.length > 0) || addingTo === task.id) && (
          <ul>
            {open && parts.map((part) => row(part, depth + 1))}
            {addingTo === task.id && (
              <li className="border-b" style={{ paddingLeft: `${(depth + 1) * 1.5 + 2}rem` }}>
                <AddRow
                  autoFocus
                  label={`Add a sub-task to ${task.title}`}
                  preset={{ projectId: task.projectId, parentId: task.id }}
                  onDone={() => setAddingTo(null)}
                />
              </li>
            )}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className="space-y-6">
      <div className={cn("hidden border-b px-1 pb-2 text-xs font-medium text-muted-foreground", COLUMNS)} aria-hidden>
        <span className="pl-[3.4rem]">Task</span>
        <span className="pl-2">Who</span>
        <span className="pl-2">Due</span>
        <span className="pl-2">Priority</span>
        <span className="pl-2">Status</span>
      </div>
      {groups.map((group) => {
        const open = !closedGroups.includes(group.key)
        return (
          <section key={group.key} aria-label={group.label}>
            <h3>
              <button
                type="button"
                aria-expanded={open}
                className="mb-1 flex items-center gap-1 rounded text-sm font-semibold"
                onClick={() => setClosedGroups(toggle(closedGroups, group.key))}
              >
                {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <span className={cn(group.alert && "text-red-700 dark:text-red-300")}>{group.label}</span>
                <span className="ml-1 font-normal text-muted-foreground">{group.tasks.length}</span>
              </button>
            </h3>
            {open && (
              <>
                <ul className="border-t">{[...group.tasks].sort(byDueThenPriority).map((task) => row(task, 0))}</ul>
                {group.preset && <AddRow label={`Add a task to ${group.label}`} preset={group.preset} className="pl-2" />}
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
