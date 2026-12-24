import { addDays, addMonths, addWeeks, isBefore, startOfDay } from "date-fns"
import { parseDate } from "@/lib/sides"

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
