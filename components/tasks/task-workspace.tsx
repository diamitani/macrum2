"use client"

import { useEffect, useState } from "react"
import { Columns3, List, Plus, Search } from "lucide-react"
import { TaskBoard } from "@/components/task-board"
import { TaskCreateDialog } from "@/components/task-create-dialog"
import { TaskTable, type TaskGroup } from "@/components/tasks/task-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAgents } from "@/context/agent-context"
import { useBusinesses } from "@/context/business-context"
import { usePlanner } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { DUE_BUCKETS, PRIORITIES, STATUSES, ancestors, dueBucket, taskTree } from "@/lib/tasks"
import { NPAO } from "@/lib/npao"
import { cn } from "@/lib/utils"

const GROUPINGS = { due: "Due date", status: "Status", npao: "NPAO", priority: "Priority", project: "Project" } as const
type Grouping = keyof typeof GROUPINGS
type View = "list" | "board"

interface TaskWorkspaceProps {
  /** One project, one company, or neither for everything. */
  projectId?: string
  companyId?: string
}

function Filter({ label, value, onChange, children }: {
  label: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 max-w-[11rem] cursor-pointer truncate rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        value !== "all" && "border-foreground font-medium",
      )}
    >
      {children}
    </select>
  )
}

/** The same task view everywhere: all tasks, one company, or one project. */
export function TaskWorkspace({ projectId, companyId }: TaskWorkspaceProps) {
  const scope = projectId ? "project" : companyId ? "company" : "all"
  const { tasks: allTasks } = useTasks()
  const { projects } = useProjects()
  const { businesses } = useBusinesses()
  const { agents } = useAgents()
  const { guesses } = usePlanner()
  const [view, setView] = useState<View>("list")
  const [grouping, setGrouping] = useState<Grouping>(projectId ? "status" : companyId ? "project" : "due")
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("all")
  const [priority, setPriority] = useState("all")
  const [who, setWho] = useState("all")
  const [project, setProject] = useState("all")
  const [creating, setCreating] = useState(false)

  // Each scope remembers how you last looked at it, on this device.
  const storageKey = `macrum_task_view_${scope}`
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}")
      if (saved.view === "list" || saved.view === "board") setView(saved.view)
      if (saved.grouping in GROUPINGS && !(scope === "project" && saved.grouping === "project")) setGrouping(saved.grouping)
    } catch {
      // Keep the defaults.
    }
  }, [storageKey, scope])
  const remember = (next: { view?: View; grouping?: Grouping }) => {
    if (next.view) setView(next.view)
    if (next.grouping) setGrouping(next.grouping)
    try {
      localStorage.setItem(storageKey, JSON.stringify({ view, grouping, ...next }))
    } catch {
      // Not remembered this time.
    }
  }

  const scopeProjects = projects
    .filter((p) => (projectId ? p.id === projectId : !companyId || p.businessId === companyId))
    .sort((a, b) => a.name.localeCompare(b.name))
  const inScope = new Set(scopeProjects.map((p) => p.id))
  const tasks = scope === "all" ? allTasks : allTasks.filter((t) => inScope.has(t.projectId))
  const companies = new Set(scopeProjects.map((p) => p.businessId))
  const team = agents.filter((a) => companies.has(a.businessId))

  const words = query.trim().toLowerCase()
  const filtering = Boolean(words) || [status, priority, who, project].some((f) => f !== "all")
  const matches = tasks.filter(
    (t) =>
      (!words || `${t.title} ${t.description ?? ""}`.toLowerCase().includes(words)) &&
      (status === "all" || t.status === status) &&
      (priority === "all" || t.priority === priority) &&
      (who === "all" || (who === "me" ? !t.agentId : t.agentId === who)) &&
      (project === "all" || t.projectId === project),
  )
  // By due date or NPAO every task stands alone, so an urgent sub-task cannot hide under a calm parent.
  const nested = grouping !== "due" && grouping !== "npao"
  // A matching sub-task brings its parents along, to show where it belongs.
  const keep = new Set(matches.flatMap((t) => [t.id, ...ancestors(tasks, t).map((a) => a.id)]))
  const shown = filtering ? tasks.filter((t) => keep.has(t.id)) : tasks
  const top = taskTree(shown).roots

  const start = projectId ? { projectId } : undefined
  const noon = () => {
    const today = new Date()
    today.setHours(12, 0, 0, 0)
    return today.toISOString()
  }
  const groups: TaskGroup[] = (() => {
    if (grouping === "due") {
      return DUE_BUCKETS.map(({ key, label }) => ({
        key,
        label,
        alert: key === "overdue",
        tasks: matches.filter((t) => dueBucket(t) === key),
        preset: start && (key === "today" ? { ...start, dueDate: noon() } : key === "none" ? start : undefined),
      }))
    }
    if (grouping === "npao") {
      const open = matches.filter((t) => t.status !== "completed")
      return NPAO.map(({ value, label }) => ({
        key: value,
        label,
        tasks: open.filter((t) => (t.npao ?? guesses.get(t.id)?.category) === value),
        preset: start && { ...start, npao: value },
      }))
    }
    if (grouping === "priority") {
      return PRIORITIES.map(({ value, label }) => ({
        key: value,
        label,
        tasks: top.filter((t) => t.priority === value),
        preset: start && { ...start, priority: value },
      }))
    }
    if (grouping === "project") {
      const known = scopeProjects
        .filter((p) => p.status !== "completed" || top.some((t) => t.projectId === p.id))
        .map((p) => ({
          key: p.id,
          label: scope === "all" ? [businesses.find((b) => b.id === p.businessId)?.name, p.name].filter(Boolean).join(" / ") : p.name,
          tasks: top.filter((t) => t.projectId === p.id),
          preset: { projectId: p.id },
        }))
        .sort((a, b) => a.label.localeCompare(b.label))
      const lost = top.filter((t) => !inScope.has(t.projectId))
      return lost.length ? [...known, { key: "lost", label: "No project", tasks: lost }] : known
    }
    return STATUSES.map(({ value, label }) => ({
      key: value,
      label,
      tasks: top.filter((t) => t.status === value),
      preset: start && value !== "completed" ? { ...start, status: value } : undefined,
    }))
  })()
  // Empty groups are noise, except where one is the obvious place to type the next task.
  const useful = groups.filter(
    (g) => g.tasks.length > 0 || (!filtering && g.preset && (["todo", "none", "medium", "priority"].includes(g.key) || (grouping === "project" && scope === "company"))),
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border p-0.5" role="group" aria-label="View">
          {(["list", "board"] as const).map((v) => (
            <Button key={v} variant={view === v ? "secondary" : "ghost"} size="sm" className="h-8" aria-pressed={view === v} onClick={() => remember({ view: v })}>
              {v === "list" ? <List className="mr-1.5 h-4 w-4" /> : <Columns3 className="mr-1.5 h-4 w-4" />}
              {v === "list" ? "List" : "Board"}
            </Button>
          ))}
        </div>
        {view === "list" && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="max-sm:sr-only">Group by</span>
            <select
              value={grouping}
              onChange={(e) => remember({ grouping: e.target.value as Grouping })}
              className="h-9 cursor-pointer rounded-md border bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {Object.entries(GROUPINGS)
                .filter(([key]) => key !== "project" || !projectId)
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
        )}
        <Button size="sm" className="ml-auto h-9" onClick={() => setCreating(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add task
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 pl-8" />
        </div>
        <Filter label="Who" value={who} onChange={setWho}>
          <option value="all">Anyone</option>
          <option value="me">Me</option>
          {team.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {scope === "all" && ` (${businesses.find((b) => b.id === a.businessId)?.name ?? "agent"})`}
            </option>
          ))}
        </Filter>
        <Filter label="Status" value={status} onChange={setStatus}>
          <option value="all">Any status</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Filter>
        <Filter label="Priority" value={priority} onChange={setPriority}>
          <option value="all">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Filter>
        {!projectId && (
          <Filter label="Project" value={project} onChange={setProject}>
            <option value="all">All projects</option>
            {scopeProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Filter>
        )}
        {filtering && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("")
              for (const reset of [setStatus, setPriority, setWho, setProject]) reset("all")
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {filtering && matches.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No tasks match these filters.</p>
      ) : view === "board" ? (
        <TaskBoard tasks={top} showProject={!projectId} projectId={projectId} />
      ) : useful.length > 0 ? (
        <TaskTable groups={useful} tasks={shown} nested={nested} showProject={!projectId && grouping !== "project"} />
      ) : (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          {scopeProjects.length === 0 ? "Create a project first. Every task belongs to one." : "No tasks yet. Add the first one."}
        </p>
      )}

      <TaskCreateDialog open={creating} onOpenChange={setCreating} defaultProjectId={projectId ?? (scopeProjects.length === 1 ? scopeProjects[0].id : undefined)} />
    </div>
  )
}
