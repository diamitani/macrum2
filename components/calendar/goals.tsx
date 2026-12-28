"use client"

import { useEffect, useState } from "react"
import { differenceInCalendarDays, format } from "date-fns"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useBusinesses } from "@/context/business-context"
import { usePlanner } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { formatMinutes } from "@/lib/npao"
import { goalStatus, type Goal, type GoalStatus } from "@/lib/planner"
import { parseDate } from "@/lib/sides"
import { cn } from "@/lib/utils"

function verdict(goal: Goal, status: GoalStatus, planned: boolean, now: Date): { text: string; tone: "good" | "bad" | "plain" } {
  const deadline = parseDate(goal.deadline)!
  if (status.total === 0) return { text: "Add tasks to its projects to plan this", tone: "plain" }
  if (status.done === status.total) return { text: "Reached", tone: "good" }
  if (differenceInCalendarDays(deadline, now) < 0) return { text: "The date has passed. Pick a new one", tone: "bad" }
  if (status.left === 0) return { text: "Nothing left for you. Agents have the rest", tone: "plain" }
  if (!planned) return { text: `${formatMinutes(status.left)} of work to plan`, tone: "plain" }
  if (status.short > 0) return { text: `${formatMinutes(status.short)} does not fit before the date`, tone: "bad" }
  if (!status.finish) return { text: `${formatMinutes(status.left)} of work left`, tone: "plain" }
  const early = differenceInCalendarDays(deadline, status.finish)
  return {
    text: `On track. Your part ends ${format(status.finish, "EEE, MMM d")}${early > 0 ? `, ${early} ${early === 1 ? "day" : "days"} early` : ""}`,
    tone: "good",
  }
}

export function Goals() {
  const { goals, ranked, blocks, schedule, now } = usePlanner()
  const { tasks } = useTasks()
  const [editing, setEditing] = useState<Goal | "new" | null>(null)
  const sorted = [...goals].sort((a, b) => a.deadline.localeCompare(b.deadline))

  return (
    <section aria-labelledby="goals">
      <div className="flex items-center gap-3">
        <h2 id="goals" className="text-lg font-semibold">
          Goals
        </h2>
        <Button variant="ghost" size="sm" onClick={() => setEditing("new")}>
          <Plus className="mr-1 h-4 w-4" />
          Set a goal
        </Button>
      </div>
      {sorted.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Name a result and a date. Macrum tells you if your free time gets you there.</p>
      ) : (
        <ul className="mt-2 divide-y rounded-lg border">
          {sorted.map((goal) => {
            const status = goalStatus(goal, ranked, tasks, blocks, now)
            const { text, tone } = verdict(goal, status, Boolean(schedule), now)
            const percent = status.total ? Math.round((status.done / status.total) * 100) : 0
            return (
              <li key={goal.id}>
                <button
                  type="button"
                  onClick={() => setEditing(goal)}
                  aria-label={`Edit goal ${goal.title}`}
                  className="grid w-full gap-x-6 gap-y-1 px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1.4fr)] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{goal.title}</span>
                    <span className="text-sm text-muted-foreground">by {format(parseDate(goal.deadline)!, "EEE, MMM d, yyyy")}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    <span className="mb-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full bg-foreground" style={{ width: `${percent}%` }} />
                    </span>
                    {status.done} of {status.total} tasks
                  </span>
                  <span
                    className={cn(
                      "text-sm font-medium",
                      tone === "good" && "text-emerald-800 dark:text-emerald-300",
                      tone === "bad" && "text-red-700 dark:text-red-300",
                    )}
                  >
                    {text}
                    {status.withAgents > 0 && status.left > 0 && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {status.withAgents} more {status.withAgents === 1 ? "task depends" : "tasks depend"} on your agents
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <GoalDialog goal={editing} onClose={() => setEditing(null)} />
    </section>
  )
}

function GoalDialog({ goal, onClose }: { goal: Goal | "new" | null; onClose: () => void }) {
  const { saveGoal, deleteGoal } = usePlanner()
  const { projects } = useProjects()
  const { getBusiness } = useBusinesses()
  const [title, setTitle] = useState("")
  const [date, setDate] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const existing = goal && goal !== "new" ? goal : undefined
  useEffect(() => {
    if (!goal) return
    setTitle(existing?.title ?? "")
    setDate(existing ? format(parseDate(existing.deadline)!, "yyyy-MM-dd") : "")
    setPicked(existing?.projectIds ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal])

  const choices = projects
    .filter((p) => p.status !== "completed" || picked.includes(p.id))
    .map((p) => ({ id: p.id, label: [getBusiness(p.businessId)?.name, p.name].filter(Boolean).join(" / ") }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const valid = picked.filter((id) => projects.some((p) => p.id === id))
  const ready = title.trim() && date && valid.length > 0

  return (
    <Dialog open={goal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!ready) return
            // Noon, so the saved day does not shift between time zones.
            saveGoal({ title: title.trim(), deadline: new Date(`${date}T12:00:00`).toISOString(), projectIds: valid }, existing?.id)
            onClose()
          }}
        >
          <DialogHeader className="text-left">
            <DialogTitle>{existing ? "Edit goal" : "Set a goal"}</DialogTitle>
            <DialogDescription>You reach it when every task in its projects is done.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="goal-title">What do you want to have done?</Label>
              <Input id="goal-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="First paying customer" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal-date">By when?</Label>
              <Input id="goal-date" type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Projects that get you there</legend>
              {choices.length === 0 ? (
                <p className="text-sm text-muted-foreground">Create a project first.</p>
              ) : (
                <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
                  {choices.map((choice) => (
                    <label key={choice.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-muted">
                      <Checkbox
                        checked={picked.includes(choice.id)}
                        onCheckedChange={(on) => setPicked(on === true ? [...picked, choice.id] : picked.filter((id) => id !== choice.id))}
                      />
                      {choice.label}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          </div>
          <DialogFooter className="gap-2">
            {existing && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                onClick={() => {
                  deleteGoal(existing.id)
                  onClose()
                }}
              >
                Delete goal
              </Button>
            )}
            <Button type="submit" disabled={!ready}>
              Save goal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
