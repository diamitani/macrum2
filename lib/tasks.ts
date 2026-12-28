import { addDays, addMonths, addWeeks, differenceInCalendarDays, isBefore, startOfDay } from "date-fns"
import { parseDate } from "@/lib/sides"
import { generateId } from "@/lib/utils"
import type { Task } from "@/context/task-context"

export type Repeat = "daily" | "weekly" | "monthly"
export const REPEAT_LABELS: Record<Repeat, string> = {
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
}

const STEP: Record<Repeat, (date: Date, amount: number) => Date> = {
  daily: addDays,
  weekly: addWeeks,
  monthly: addMonths,
}

/** Next due date after today. Skips dates that were missed, so late tasks do not pile up. */
export function nextDueDate(dueDate: string | undefined, repeat: Repeat, now = new Date()): string {
  const base = parseDate(dueDate) ?? now
  const tomorrow = startOfDay(addDays(now, 1))
  let step = 1
  while (isBefore(STEP[repeat](base, step), tomorrow)) step++
  return STEP[repeat](base, step).toISOString()
}

/**
 * Works out what a change to a task means. Finishing a repeating task creates the next one;
 * reopening it (e.g. ticked by mistake) removes that next one, unless work on it has started.
 */
export function applyTaskChange(existing: Task, updates: Partial<Task>): { updated: Task; next: Task | null; undoId?: string } {
  const now = new Date().toISOString()
  const updated: Task = {
    ...existing,
    ...updates,
    dependsOn: updates.dependsOn?.filter(Boolean) || existing.dependsOn,
    updatedAt: now,
  }
  let next: Task | null = null
  let undoId: string | undefined
  if (updated.status === "completed" && existing.status !== "completed" && updated.repeat) {
    next = {
      ...updated,
      id: generateId(),
      status: "todo",
      dueDate: nextDueDate(updated.dueDate, updated.repeat),
      nextTaskId: undefined,
      createdAt: now,
      updatedAt: now,
    }
    updated.nextTaskId = next.id
  }
  if (updated.status !== "completed" && existing.status === "completed") {
    undoId = existing.nextTaskId
    updated.nextTaskId = undefined
  }
  return { updated, next, undoId }
}

export const STATUSES: { value: Task["status"]; label: string; tone: string }[] = [
  { value: "todo", label: "To do", tone: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100" },
  { value: "in-progress", label: "In progress", tone: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100" },
  { value: "in-review", label: "In review", tone: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100" },
  { value: "completed", label: "Done", tone: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" },
]
export const PRIORITIES: { value: Task["priority"]; label: string }[] = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
]

/**
 * Sub-tasks are tasks with a `parentId`, to any depth. A task whose parent is missing, or that
 * somehow ends up inside itself, counts as top level so it can never disappear.
 */
export function taskTree<T extends { id: string; parentId?: string }>(tasks: T[]) {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const looped = (task: T) => {
    const seen = new Set<string>()
    for (let at: T | undefined = task; at; at = at.parentId ? byId.get(at.parentId) : undefined) {
      if (seen.has(at.id)) return true
      seen.add(at.id)
    }
    return false
  }
  const roots: T[] = []
  const children = new Map<string, T[]>()
  for (const task of tasks) {
    if (!task.parentId || !byId.has(task.parentId) || looped(task)) roots.push(task)
    else children.set(task.parentId, [...(children.get(task.parentId) ?? []), task])
  }
  return { roots, childrenOf: (id: string) => children.get(id) ?? [] }
}

/** Every task below this one. */
export function descendants<T extends { id: string; parentId?: string }>(tasks: T[], id: string): T[] {
  const { childrenOf } = taskTree(tasks)
  const found: T[] = []
  const queue = [...childrenOf(id)]
  for (let task = queue.shift(); task; task = queue.shift()) {
    found.push(task)
    queue.push(...childrenOf(task.id))
  }
  return found
}

/** The tasks above this one, outermost first. */
export function ancestors<T extends { id: string; parentId?: string }>(tasks: T[], task: T): T[] {
  const path: T[] = []
  let at = tasks.find((t) => t.id === task.parentId)
  while (at && at.id !== task.id && !path.includes(at)) {
    path.unshift(at)
    const parentId: string | undefined = at.parentId
    at = tasks.find((t) => t.id === parentId)
  }
  return path
}

/** Fresh sub-tasks for the next round of a repeating task, with due dates moved along by the same amount. */
export function copySubtasks(tasks: Task[], from: Task, to: Task): Task[] {
  const start = parseDate(from.dueDate)
  const end = parseDate(to.dueDate)
  const shift = start && end ? differenceInCalendarDays(end, start) : null
  // A finished repeating sub-task already made its own next one, which is in the list too.
  const originals = descendants(tasks, from.id).filter((task) => !task.nextTaskId)
  const newId = new Map([[from.id, to.id], ...originals.map((task): [string, string] => [task.id, generateId()])])
  return originals.map((task) => {
    const due = parseDate(task.dueDate)
    return {
      ...task,
      id: newId.get(task.id)!,
      parentId: newId.get(task.parentId!) ?? to.id,
      status: "todo",
      dueDate: due && shift !== null ? addDays(due, shift).toISOString() : undefined,
      dependsOn: [],
      createdAt: to.createdAt,
      updatedAt: to.updatedAt,
    }
  })
}

export type DueBucket = "overdue" | "today" | "week" | "later" | "none" | "done"
export const DUE_BUCKETS: { key: DueBucket; label: string }[] = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "week", label: "Next 7 days" },
  { key: "later", label: "Later" },
  { key: "none", label: "No due date" },
  { key: "done", label: "Completed" },
]

export function dueBucket(task: { status: string; dueDate?: string }, now = new Date()): DueBucket {
  if (task.status === "completed") return "done"
  const due = parseDate(task.dueDate)
  if (!due) return "none"
  const today = startOfDay(now)
  if (due < today) return "overdue"
  if (due < addDays(today, 1)) return "today"
  if (due < addDays(today, 8)) return "week"
  return "later"
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 }

/** Earliest due first, then highest priority. */
export function byDueThenPriority(
  a: { dueDate?: string; priority: "low" | "medium" | "high" },
  b: { dueDate?: string; priority: "low" | "medium" | "high" },
): number {
  const day = (value?: string) => {
    const date = parseDate(value)
    return date ? startOfDay(date).getTime() : Number.MAX_SAFE_INTEGER
  }
  return day(a.dueDate) - day(b.dueDate) || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
}
