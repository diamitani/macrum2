"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { TaskItem } from "@/components/task-item"
import type { Task } from "@/context/task-context"
import { DUE_BUCKETS, byDueThenPriority, dueBucket, type DueBucket } from "@/lib/tasks"
import { cn } from "@/lib/utils"

/** Tasks in sections by when they are due. Completed starts closed. */
export function TaskGroups({ tasks, showProject = true }: { tasks: Task[]; showProject?: boolean }) {
  const [closed, setClosed] = useState<DueBucket[]>(["done"])

  return (
    <div className="space-y-6">
      {DUE_BUCKETS.map(({ key, label }) => {
        const own = tasks.filter((task) => dueBucket(task) === key).sort(byDueThenPriority)
        if (own.length === 0) return null
        const isClosed = closed.includes(key)
        return (
          <section key={key} aria-label={label}>
            <button
              type="button"
              aria-expanded={!isClosed}
              className="mb-2 flex items-center gap-1 rounded text-sm font-semibold"
              onClick={() => setClosed(isClosed ? closed.filter((k) => k !== key) : [...closed, key])}
            >
              {isClosed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              <span className={cn(key === "overdue" && "text-destructive")}>{label}</span>
              <span className="ml-1 font-normal text-muted-foreground">{own.length}</span>
            </button>
            {!isClosed && (
              <div className="space-y-2">
                {own.map((task) => (
                  <TaskItem key={task.id} task={task} showProject={showProject} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
