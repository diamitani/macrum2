
"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { format } from "date-fns"
import { CalendarIcon, Loader2 } from "lucide-react"
import { REPEAT_LABELS, type Repeat } from "@/lib/tasks"
import { parseDate } from "@/lib/sides"
import { useTasks, type Task } from "@/context/task-context"
import { useAgents } from "@/context/agent-context"
import { useProjects } from "@/context/project-context"

interface TaskCreateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultDate?: Date
  defaultProjectId?: string
  /** Edit this task instead of creating one. */
  task?: Task
}

export function TaskCreateDialog({ open, onOpenChange, defaultDate, defaultProjectId, task }: TaskCreateDialogProps) {
  const initialForm = () => ({
    title: task?.title ?? "",
    description: task?.description ?? "",
    priority: task?.priority ?? "medium",
    status: task?.status ?? "todo",
    projectId: task?.projectId ?? defaultProjectId ?? "",
    repeat: task?.repeat ?? "never",
    agentId: task?.agentId ?? "me",
  })
  const initialDate = () => (task ? (parseDate(task.dueDate) ?? undefined) : (defaultDate ?? new Date()))

  const [date, setDate] = useState<Date | undefined>(initialDate)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { addTask, updateTask } = useTasks()
  const { projects } = useProjects()
  const { agents } = useAgents()
  const [formData, setFormData] = useState(initialForm)

  // Start fresh each time the dialog opens.
  useEffect(() => {
    if (open) {
      setFormData(initialForm())
      setDate(initialDate())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  // Agents only take work from their own company.
  const companyId = projects.find((p) => p.id === formData.projectId)?.businessId
  const team = agents.filter((a) => a.businessId === companyId)
  const agentId = team.some((a) => a.id === formData.agentId) ? formData.agentId : "me"

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.title.trim()) {
      return
    }

    if (!formData.projectId) {
      return
    }

    setIsSubmitting(true)

    try {
      const values = {
        title: formData.title.trim(),
        description: formData.description,
        priority: formData.priority as Task["priority"],
        status: formData.status as Task["status"],
        projectId: formData.projectId,
        dueDate: date?.toISOString(),
        repeat: formData.repeat === "never" ? undefined : (formData.repeat as Repeat),
        agentId: agentId === "me" ? undefined : agentId,
      }
      if (task) await updateTask(task.id, values)
      else await addTask(values)
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving task:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{task ? "Edit task" : "Create New Task"}</DialogTitle>
            <DialogDescription>{task ? "Change anything about this task." : "Add a new task to your project."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                placeholder="Enter task title"
                value={formData.title}
                onChange={(e) => handleChange("title", e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Enter task description"
                value={formData.description}
                onChange={(e) => handleChange("description", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Due Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left font-normal">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date ? format(date, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-2">
                <Label>Priority</Label>
                <Select value={formData.priority} onValueChange={(value) => handleChange("priority", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={formData.status} onValueChange={(value) => handleChange("status", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">Todo</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="in-review">In Review</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Project</Label>
                <Select value={formData.projectId} onValueChange={(value) => handleChange("projectId", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {team.length > 0 && (
              <div className="grid gap-2">
                <Label htmlFor="task-agent">Who does it</Label>
                <Select value={agentId} onValueChange={(value) => handleChange("agentId", value)}>
                  <SelectTrigger id="task-agent">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="me">Me</SelectItem>
                    {team.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        {agent.name} (agent)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="task-repeat">Repeats</Label>
              <Select value={formData.repeat} onValueChange={(value) => handleChange("repeat", value)}>
                <SelectTrigger id="task-repeat">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">Never</SelectItem>
                  {Object.entries(REPEAT_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting || !formData.title.trim() || !formData.projectId}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                task ? "Save changes" : "Create Task"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
