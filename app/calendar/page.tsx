"use client"

import { useEffect, useState } from "react"
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { TaskCreateDialog } from "@/components/task-create-dialog"
import { useOpenTask } from "@/components/tasks/fields"
import { Button } from "@/components/ui/button"
import { useBusinesses } from "@/context/business-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { parseDate, sideOf } from "@/lib/sides"
import { byDueThenPriority } from "@/lib/tasks"
import { cn } from "@/lib/utils"

type View = "week" | "month"
const MAX_PER_DAY = 4
const dayKey = (date: Date) => format(date, "yyyy-MM-dd")

/** Tasks on the day they are due. Blue is yours, green is for a client. */
export default function CalendarPage() {
  const [date, setDate] = useState(() => new Date())
  const [view, setView] = useState<View>("month")
  const [adding, setAdding] = useState<Date | null>(null)
  const [full, setFull] = useState<string | null>(null)
  const { tasks } = useTasks()
  const { getProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const openTask = useOpenTask()

  // Whichever view you used last, on this device.
  useEffect(() => {
    try {
      if (localStorage.getItem("macrum_calendar_view") === "week") setView("week")
    } catch {
      // Month it is.
    }
  }, [])
  const changeView = (next: View) => {
    setView(next)
    try {
      localStorage.setItem("macrum_calendar_view", next)
    } catch {
      // Not remembered this time.
    }
  }

  const days =
    view === "week"
      ? eachDayOfInterval({ start: startOfWeek(date), end: endOfWeek(date) })
      : eachDayOfInterval({ start: startOfWeek(startOfMonth(date)), end: endOfWeek(endOfMonth(date)) })
  const byDay = new Map<string, Task[]>()
  for (const task of [...tasks].sort(byDueThenPriority)) {
    const due = parseDate(task.dueDate)
    if (due) byDay.set(dayKey(due), [...(byDay.get(dayKey(due)) ?? []), task])
  }
  const move = (step: number) => setDate(view === "week" ? addDays(date, step * 7) : addMonths(date, step))
  const sideOfTask = (task: Task) => {
    const company = getBusiness(getProject(task.projectId)?.businessId ?? "")
    return company ? sideOf(company) : "portfolio"
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <Button onClick={() => setAdding(new Date())}>
          <Plus className="mr-2 h-4 w-4" />
          Add task
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label={`Previous ${view}`} onClick={() => move(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" onClick={() => setDate(new Date())}>
          Today
        </Button>
        <Button variant="outline" size="icon" aria-label={`Next ${view}`} onClick={() => move(1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h2 className="ml-1 text-lg font-semibold" aria-live="polite">
          {view === "week" ? `Week of ${format(days[0], "MMM d, yyyy")}` : format(date, "MMMM yyyy")}
        </h2>
        <div className="ml-auto flex rounded-md border p-0.5" role="group" aria-label="View">
          {(["week", "month"] as const).map((v) => (
            <Button key={v} size="sm" variant={view === v ? "secondary" : "ghost"} aria-pressed={view === v} className="capitalize" onClick={() => changeView(v)}>
              {v}
            </Button>
          ))}
        </div>
      </div>

      <div className="hidden grid-cols-7 text-xs font-medium text-muted-foreground md:grid" aria-hidden>
        {days.slice(0, 7).map((day) => (
          <span key={day.toISOString()} className="px-2">
            {format(day, "EEE")}
          </span>
        ))}
      </div>
      {/* Seven columns when there is room; on a phone, one day under the other. */}
      <ul className="!mt-2 border-l border-t md:grid md:grid-cols-7">
        {days.map((day) => {
          const key = dayKey(day)
          const own = byDay.get(key) ?? []
          const outside = view === "month" && !isSameMonth(day, date)
          const limit = view === "week" || full === key ? own.length : MAX_PER_DAY
          return (
            <li
              key={key}
              className={cn(
                "group border-b border-r p-1.5",
                view === "week" ? "md:min-h-[24rem]" : "md:min-h-[7.5rem]",
                outside && "bg-muted/40 max-md:hidden",
                view === "month" && own.length === 0 && !isToday(day) && "max-md:hidden",
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 items-center rounded-full px-1.5 text-xs font-medium",
                    outside && "text-muted-foreground",
                    isToday(day) && "bg-foreground text-background",
                  )}
                >
                  <span className="md:hidden">{format(day, "EEE, MMM d")}</span>
                  <span className="hidden md:inline">{format(day, "d")}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Add a task due ${format(day, "MMMM d")}`}
                  className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                  onClick={() => setAdding(day)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="mt-1 space-y-1">
                {own.slice(0, limit).map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => openTask(task.id)}
                      title={task.title}
                      className={cn(
                        "block w-full truncate rounded px-1.5 py-1 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        sideOfTask(task) === "client"
                          ? "bg-emerald-100 text-emerald-950 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-50"
                          : "bg-blue-100 text-blue-950 hover:bg-blue-200 dark:bg-blue-950 dark:text-blue-50",
                        task.status === "completed" && "font-normal line-through opacity-70",
                      )}
                    >
                      {task.title}
                    </button>
                  </li>
                ))}
              </ul>
              {own.length > limit && (
                <button type="button" className="mt-1 px-1.5 text-xs text-muted-foreground hover:underline" onClick={() => setFull(key)}>
                  {own.length - limit} more
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <TaskCreateDialog open={adding !== null} onOpenChange={(open) => !open && setAdding(null)} defaultDate={adding ?? undefined} />
    </div>
  )
}
