"use client"

import { useEffect, useState } from "react"
import { CompanySelect } from "@/components/company-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useProjects, type Project } from "@/context/project-context"

interface ProjectEditDialogProps {
  project: Project
  open: boolean
  onOpenChange: (open: boolean) => void
}

const toForm = (project: Project) => ({
  name: project.name,
  description: project.description,
  businessId: project.businessId,
  status: project.status,
  priority: project.priority,
  dueDate: project.dueDate?.slice(0, 10) ?? "",
  repoUrl: project.repoUrl ?? "",
})

/** Edit a project, including moving it to another company on either side. */
export function ProjectEditDialog({ project, open, onOpenChange }: ProjectEditDialogProps) {
  const { updateProject } = useProjects()
  const [form, setForm] = useState(() => toForm(project))

  useEffect(() => {
    if (open) setForm(toForm(project))
  }, [open, project])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const dateChanged = form.dueDate !== toForm(project).dueDate
    updateProject(project.id, {
      ...form,
      name: form.name.trim(),
      repoUrl: form.repoUrl.trim() || undefined,
      // Noon local time, so the saved day does not shift between time zones.
      dueDate: !dateChanged ? project.dueDate : form.dueDate ? new Date(`${form.dueDate}T12:00:00`).toISOString() : "",
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
          <DialogDescription>Change the company to move this project.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="project-name">Name</Label>
            <Input
              id="project-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="project-company">Company</Label>
            <CompanySelect
              id="project-company"
              value={form.businessId}
              onValueChange={(businessId) => setForm({ ...form, businessId })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="project-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(value) => setForm({ ...form, status: value as Project["status"] })}
              >
                <SelectTrigger id="project-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="planning">Planning</SelectItem>
                  <SelectItem value="in-progress">In progress</SelectItem>
                  <SelectItem value="in-review">In review</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-priority">Priority</Label>
              <Select
                value={form.priority}
                onValueChange={(value) => setForm({ ...form, priority: value as Project["priority"] })}
              >
                <SelectTrigger id="project-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-due">Due date</Label>
              <Input
                id="project-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="project-repo">Code repository link</Label>
            <Input
              id="project-repo"
              type="url"
              placeholder="https://github.com/..."
              value={form.repoUrl}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!form.name.trim() || !form.businessId}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
