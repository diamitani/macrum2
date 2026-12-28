"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { format } from "date-fns"
import { CalendarIcon, Plus } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useAgents } from "@/context/agent-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { parseQuickAdd } from "@/lib/quick-add"
import { parseDate } from "@/lib/sides"
import { PRIORITIES, STATUSES, dueBucket } from "@/lib/tasks"
import { cn } from "@/lib/utils"

/** Task fields that save the moment they change. Used by the list and the side panel. */

const FIELD =
  "h-8 cursor-pointer appearance-none rounded-md border border-transparent bg-transparent px-2 text-sm hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export const TASK_PANEL_EVENT = "macrum:open-task"

/** Opens a task in the side panel. The address changes too, so it can be shared and Back works. */
export function useOpenTask() {
  return useCallback((id: string | null) => {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("task", id)
    else url.searchParams.delete("task")
    window.history.pushState(null, "", url)
    window.dispatchEvent(new CustomEvent(TASK_PANEL_EVENT, { detail: id }))
  }, [])
}

interface FieldProps {
  task: Task
  className?: string
}

export function StatusField({ task, className }: FieldProps) {
  const { updateTask } = useTasks()
  return (
    <select
      aria-label={`Status of ${task.title}`}
      value={task.status}
      onChange={(e) => void updateTask(task.id, { status: e.target.value as Task["status"] }, true)}
      className={cn(FIELD, "font-medium", STATUSES.find((s) => s.value === task.status)?.tone, className)}
    >
      {STATUSES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )
}

export function PriorityField({ task, className }: FieldProps) {
  const { updateTask } = useTasks()
  return (
    <select
      aria-label={`Priority of ${task.title}`}
      value={task.priority}
      onChange={(e) => void updateTask(task.id, { priority: e.target.value as Task["priority"] }, true)}
      className={cn(
        FIELD,
        task.priority === "high" && "font-semibold text-red-700 dark:text-red-300",
        task.priority === "low" && "text-muted-foreground",
        className,
      )}
    >
      {PRIORITIES.map((p) => (
        <option key={p.value} value={p.value}>
          {p.label}
        </option>
      ))}
    </select>
  )
}

export function WhoField({ task, className }: FieldProps) {
  const { updateTask } = useTasks()
  const { agents } = useAgents()
  const { getProject } = useProjects()
  // Agents only take work from their own company.
  const companyId = getProject(task.projectId)?.businessId
  const team = agents.filter((a) => a.businessId === companyId)
  return (
    <select
      aria-label={`Who does ${task.title}`}
      value={team.some((a) => a.id === task.agentId) ? task.agentId : ""}
      onChange={(e) => void updateTask(task.id, { agentId: e.target.value || undefined }, true)}
      className={cn(FIELD, "truncate", !task.agentId && "text-muted-foreground", className)}
    >
      <option value="">Me</option>
      {team.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name} (agent)
        </option>
      ))}
    </select>
  )
}

export function DueField({ task, className }: FieldProps) {
  const { updateTask } = useTasks()
  const [open, setOpen] = useState(false)
  const due = parseDate(task.dueDate)
  const save = (date?: Date) => {
    // Noon, so the saved day does not shift between time zones.
    if (date) date.setHours(12, 0, 0, 0)
    void updateTask(task.id, { dueDate: date?.toISOString() }, true)
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Due date of ${task.title}: ${due ? format(due, "MMM d, yyyy") : "none"}`}
          className={cn(
            FIELD,
            "flex items-center gap-1.5 whitespace-nowrap",
            !due && "text-muted-foreground",
            dueBucket(task) === "overdue" && "font-semibold text-red-700 dark:text-red-300",
            className,
          )}
        >
          <CalendarIcon className="h-3.5 w-3.5" aria-hidden />
          {due ? format(due, due.getFullYear() === new Date().getFullYear() ? "MMM d" : "MMM d, yyyy") : "No date"}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={due ?? undefined} defaultMonth={due ?? undefined} onSelect={(d) => save(d)} initialFocus />
        {due && (
          <button type="button" className="w-full border-t p-3 text-sm hover:bg-muted" onClick={() => save()}>
            Remove date
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

interface TextFieldProps {
  value: string
  onSave: (value: string) => void
  label: string
  placeholder?: string
  /** One line of text that may not be left empty. */
  title?: boolean
  className?: string
}

/** Text that saves shortly after typing stops, on leaving it, and when it goes away. */
export function TextField({ value, onSave, label, placeholder, title, className }: TextFieldProps) {
  const [draft, setDraft] = useState(value)
  const state = useRef({ draft: value, saved: value, onSave })
  state.current.onSave = onSave
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const commit = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const s = state.current
    const text = title ? s.draft.trim() : s.draft
    if (text === s.saved || (title && !text)) return
    s.saved = text
    s.onSave(text)
  }, [title])

  // Take over changes made elsewhere, unless this field has unsaved typing.
  useEffect(() => {
    const s = state.current
    if (value === s.saved) return
    if (s.draft === s.saved) {
      s.draft = value
      setDraft(value)
    }
    s.saved = value
  }, [value])
  useEffect(() => commit, [commit])

  return (
    <textarea
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      rows={title ? 1 : 4}
      onChange={(e) => {
        const text = title ? e.target.value.replace(/\n/g, " ") : e.target.value
        state.current.draft = text
        setDraft(text)
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(commit, 600)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.currentTarget.blur()
        if (title && e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      onBlur={() => {
        commit()
        if (title && !state.current.draft.trim()) {
          state.current.draft = state.current.saved
          setDraft(state.current.saved)
        }
      }}
      className={cn(
        "w-full resize-none rounded-md border border-transparent bg-transparent px-2 py-1.5 [field-sizing:content] hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    />
  )
}

interface AddRowProps {
  /** What the new task starts with. */
  preset: Pick<Task, "projectId"> & Partial<Task>
  label: string
  autoFocus?: boolean
  onDone?: () => void
  className?: string
}

/** Type, press Enter, type the next one. Understands "friday" and "!high". */
export function AddRow({ preset, label, autoFocus, onDone, className }: AddRowProps) {
  const { addTask } = useTasks()
  const [text, setTextState] = useState("")
  const latest = useRef("")
  const setText = (value: string) => {
    latest.current = value
    setTextState(value)
  }
  const save = () => {
    const { title, dueDate, priority, repeat } = parseQuickAdd(latest.current, [])
    if (!title) return
    setText("")
    void addTask(
      {
        status: "todo",
        title,
        repeat,
        ...preset,
        dueDate: dueDate ?? preset.dueDate,
        priority: priority === "medium" ? (preset.priority ?? "medium") : priority,
      },
      true,
    )
  }
  return (
    <form
      className={cn("flex items-center gap-2 text-muted-foreground", className)}
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <Plus className="h-4 w-4 shrink-0" aria-hidden />
      <input
        aria-label={label}
        placeholder={label}
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="done"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setText("")
            e.currentTarget.blur()
          }
        }}
        onBlur={() => {
          save()
          onDone?.()
        }}
        className="h-9 w-full rounded-md bg-transparent px-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </form>
  )
}
