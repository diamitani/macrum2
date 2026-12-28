"use client"

import type React from "react"
import { createContext, useContext, useCallback } from "react"
import { generateId } from "@/lib/utils"
import type { Npao } from "@/lib/npao"
import { applyTaskChange, copySubtasks, descendants, type Repeat } from "@/lib/tasks"
import { useCloudList } from "@/context/cloud-context"
import { useProjects } from "@/context/project-context"
import { toast } from "@/components/ui/use-toast"

export interface Task {
  id: string
  title: string
  description?: string
  status: "todo" | "in-progress" | "in-review" | "completed"
  priority: "low" | "medium" | "high"
  dueDate?: string
  createdAt: string
  updatedAt: string
  projectId: string // Ensure every task is linked to a project
  /** The task this one is a part of. */
  parentId?: string
  businessId?: string // Optional, if tasks can be directly linked or via project
  assignedTo?: string[] // User IDs
  /** The agent this task belongs to, if it is not yours. */
  agentId?: string
  tags?: string[]
  dependsOn?: string[] // Array of task IDs this task depends on
  /** What kind of work this is. Missing means the NPAO agent is still guessing. */
  npao?: Npao
  /** Time still needed, in minutes. Missing means the NPAO agent is still guessing. */
  minutes?: number
  /** Finishing the task creates the next one. */
  repeat?: Repeat
  /** The task created when this repeating one was finished. */
  nextTaskId?: string
}

interface TaskContextType {
  tasks: Task[]
  isLoading: boolean
  /** `quiet` skips the pop-up message, for edits the person can already see on screen. */
  addTask: (taskData: Omit<Task, "id" | "createdAt" | "updatedAt">, quiet?: boolean) => Promise<Task | null>
  updateTask: (taskId: string, updates: Partial<Task>, quiet?: boolean) => Promise<Task | null>
  /** Also deletes its sub-tasks. */
  deleteTask: (taskId: string) => Promise<boolean>
  getTaskById: (taskId: string) => Task | undefined
  getTasksByProjectId: (projectId: string) => Task[]
  getTasksByBusinessId: (businessId: string) => Task[]
  getDependentTasks: (taskId: string) => Task[] // Tasks that depend on this task
  getPrerequisiteTasks: (taskId: string) => Task[] // Tasks this task depends on
}

const TaskContext = createContext<TaskContextType | undefined>(undefined)

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks, isLoading] = useCloudList<Task>("task")
  const { projects } = useProjects()

  const addTask = useCallback(async (taskData: Omit<Task, "id" | "createdAt" | "updatedAt">, quiet = false): Promise<Task | null> => {
    if (!taskData.projectId) {
      toast({ title: "Error", description: "Task must be associated with a project.", variant: "destructive" })
      return null
    }
    const newTask: Task = {
      id: generateId(),
      ...taskData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dependsOn: taskData.dependsOn?.filter((depId) => depId !== undefined && depId !== null) || [], // Ensure valid IDs
    }
    setTasks((prevTasks) => [...prevTasks, newTask])
    if (!quiet) toast({ title: "Success", description: `Task "${newTask.title}" created.` })
    return newTask
  }, [setTasks])

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<Task>, quiet = false): Promise<Task | null> => {
      const companyOf = (projectId: string) => projects.find((p) => p.id === projectId)?.businessId
      let result: ReturnType<typeof applyTaskChange> | undefined
      // Always works from the newest list, so two quick edits cannot undo each other.
      setTasks((prev) => {
        const existing = prev.find((task) => task.id === taskId)
        if (!existing) return prev
        const change = { ...updates }
        const below = descendants(prev, taskId)
        const moved = change.projectId !== undefined && change.projectId !== existing.projectId
        const newCompany = moved && companyOf(change.projectId!) !== companyOf(existing.projectId)
        if (moved) {
          change.parentId = undefined
          // Agents only work for their own company.
          if (newCompany && !("agentId" in change)) change.agentId = undefined
        }
        result = applyTaskChange(existing, change)
        const { updated, next, undoId } = result

        // Reopening takes back the repeat it created, unless work on that one has started.
        const undo = prev.find((task) => task.id === undoId)
        const undoAll = undo ? [undo, ...descendants(prev, undo.id)] : []
        const removed = new Set(undoAll.every((t) => t.status === "todo") ? undoAll.map((t) => t.id) : [])
        const belowIds = new Set(below.map((task) => task.id))
        const list = prev
          .filter((task) => !removed.has(task.id))
          .map((task) => {
            if (task.id === taskId) return updated
            if (!moved || !belowIds.has(task.id)) return task
            return {
              ...task,
              projectId: updated.projectId,
              agentId: newCompany ? undefined : task.agentId,
              updatedAt: updated.updatedAt,
            }
          })
        return next ? [...list, next, ...copySubtasks(list, updated, next)] : list
      })
      if (!result) {
        toast({ title: "Error", description: "Task not found for update.", variant: "destructive" })
        return null
      }
      const { updated, next } = result
      if (next || !quiet) {
        toast({
          title: "Success",
          description: next
            ? `Done. Next "${updated.title}" is due ${new Date(next.dueDate!).toLocaleDateString()}.`
            : `Task "${updated.title}" updated.`,
        })
      }
      return updated
    },
    [projects, setTasks],
  )

  const deleteTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      let title: string | undefined
      setTasks((prev) => {
        const target = prev.find((task) => task.id === taskId)
        if (!target) return prev
        title = target.title
        const gone = new Set([taskId, ...descendants(prev, taskId).map((task) => task.id)])
        return prev
          .filter((task) => !gone.has(task.id))
          .map((task) =>
            task.dependsOn?.some((id) => gone.has(id))
              ? { ...task, dependsOn: task.dependsOn.filter((id) => !gone.has(id)) }
              : task,
          )
      })
      if (title === undefined) {
        toast({ title: "Error", description: "Task not found for deletion.", variant: "destructive" })
        return false
      }
      toast({ title: "Success", description: `Task "${title}" deleted.` })
      return true
    },
    [setTasks],
  )

  const getTaskById = useCallback((taskId: string) => tasks.find((task) => task.id === taskId), [tasks])
  const getTasksByProjectId = useCallback(
    (projectId: string) => tasks.filter((task) => task.projectId === projectId),
    [tasks],
  )
  const getTasksByBusinessId = useCallback(
    (businessId: string) => tasks.filter((task) => task.businessId === businessId),
    [tasks],
  )

  const getDependentTasks = useCallback(
    (taskId: string) => {
      return tasks.filter((task) => task.dependsOn?.includes(taskId))
    },
    [tasks],
  )

  const getPrerequisiteTasks = useCallback(
    (taskId: string) => {
      const task = getTaskById(taskId)
      if (!task || !task.dependsOn) return []
      return tasks.filter((t) => task.dependsOn!.includes(t.id))
    },
    [tasks, getTaskById],
  )

  return (
    <TaskContext.Provider
      value={{
        tasks,
        isLoading,
        addTask,
        updateTask,
        deleteTask,
        getTaskById,
        getTasksByProjectId,
        getTasksByBusinessId,
        getDependentTasks,
        getPrerequisiteTasks,
      }}
    >
      {children}
    </TaskContext.Provider>
  )
}

export const useTasks = () => {
  const context = useContext(TaskContext)
  if (context === undefined) {
    throw new Error("useTasks must be used within a TaskProvider")
  }
  return context
}
