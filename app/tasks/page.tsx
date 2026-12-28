"use client"

import { TaskWorkspace } from "@/components/tasks/task-workspace"

export default function TasksPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
        <p className="text-muted-foreground">Everything to do, across every company</p>
      </div>
      <TaskWorkspace />
    </div>
  )
}
