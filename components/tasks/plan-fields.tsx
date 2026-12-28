"use client"

import { format } from "date-fns"
import { Lock, LockOpen, X } from "lucide-react"
import { useOpenTask } from "@/components/tasks/fields"
import { usePlanner } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { wouldLoop } from "@/lib/npao"
import { ancestors, descendants } from "@/lib/tasks"

/** Tasks that have to be done before this one. That makes them a Necessity. */
export function AfterField({ task }: { task: Task }) {
  const { tasks, updateTask } = useTasks()
  const { getProject } = useProjects()
  const openTask = useOpenTask()
  const current = tasks.filter((t) => task.dependsOn?.includes(t.id))
  const related = new Set([task.id, ...ancestors(tasks, task).map((t) => t.id), ...descendants(tasks, task.id).map((t) => t.id)])
  const company = getProject(task.projectId)?.businessId
  const choices = tasks
    .filter((t) => t.status !== "completed" && !related.has(t.id) && !task.dependsOn?.includes(t.id))
    .filter((t) => getProject(t.projectId)?.businessId === company && !wouldLoop(tasks, task.id, t.id))
    .sort((a, b) => Number(b.projectId === task.projectId) - Number(a.projectId === task.projectId) || a.title.localeCompare(b.title))
  const save = (ids: string[]) => void updateTask(task.id, { dependsOn: ids }, true)

  return (
    <div className="space-y-1">
      {current.map((t) => (
        <div key={t.id} className="flex items-center gap-1 pl-2">
          <button type="button" onClick={() => openTask(t.id)} className={`min-w-0 truncate rounded text-left text-sm hover:underline ${t.status === "completed" ? "text-muted-foreground line-through" : ""}`}>
            {t.title}
          </button>
          <button
            type="button"
            aria-label={`No longer wait for ${t.title}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
            onClick={() => save((task.dependsOn ?? []).filter((id) => id !== t.id))}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {choices.length > 0 && (
        <select
          aria-label="Add a task that comes first"
          value=""
          onChange={(e) => {
            if (!e.target.value) return
            save([...(task.dependsOn ?? []), e.target.value])
            // Something now waits for it, which is what a Necessity is.
            void updateTask(e.target.value, { npao: "necessity" }, true)
          }}
          className="h-8 w-full cursor-pointer appearance-none truncate rounded-md border border-transparent bg-transparent px-2 text-sm text-muted-foreground hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{current.length > 0 ? "Add another" : "Nothing. Pick a task"}</option>
          {choices.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      )}
      {choices.length === 0 && current.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">Nothing</p>}
    </div>
  )
}

/** When this task is planned. Changing a time fixes it in place. */
export function PlannedField({ task }: { task: Task }) {
  const { blocks, now, moveBlock, unlockBlock } = usePlanner()
  const own = blocks.filter((b) => b.taskId === task.id && new Date(b.end) > now)
  if (own.length === 0) return null
  return (
    <>
      <dt className="self-start pt-1.5 text-muted-foreground">Planned</dt>
      <dd className="space-y-1">
        {own.map((block, i) => (
          <div key={block.id} className="flex items-center gap-1">
            <input
              type="datetime-local"
              step={900}
              aria-label={`Planned start ${i + 1}`}
              value={format(new Date(block.start), "yyyy-MM-dd'T'HH:mm")}
              onChange={(e) => {
                const at = new Date(e.target.value)
                if (!Number.isNaN(at.getTime()) && at.getFullYear() > 2000) moveBlock(block.id, at)
              }}
              className="h-8 min-w-0 rounded-md border border-transparent bg-transparent px-2 text-sm hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="whitespace-nowrap text-xs text-muted-foreground">to {format(new Date(block.end), "h:mm a")}</span>
            {block.pinned && (
              <button
                type="button"
                aria-label="Let Macrum move this block"
                title="Fixed. Click to let Macrum move it"
                className="group flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
                onClick={() => unlockBlock(block.id)}
              >
                <Lock className="h-3.5 w-3.5 group-hover:hidden" />
                <LockOpen className="hidden h-3.5 w-3.5 group-hover:block" />
              </button>
            )}
          </div>
        ))}
      </dd>
    </>
  )
}
