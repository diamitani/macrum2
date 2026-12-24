"use client"

import { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { Trash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { HealthBadge } from "@/components/health-badge"
import { useProjects, type Project } from "@/context/project-context"
import { HEALTH, HEALTH_KEYS, currentHealth, type Health } from "@/lib/health"
import { cn, generateId } from "@/lib/utils"

/** Post how a project is going, and look back at earlier updates. */
export function ProjectUpdates({ project }: { project: Project }) {
  const { updateProject } = useProjects()
  const [health, setHealth] = useState<Health>(currentHealth(project) ?? "on-track")
  const [note, setNote] = useState("")
  const updates = project.updates ?? []

  const post = (e: React.FormEvent) => {
    e.preventDefault()
    updateProject(project.id, {
      updates: [{ id: generateId(), health, note: note.trim(), createdAt: new Date().toISOString() }, ...updates],
    })
    setNote("")
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form onSubmit={post} className="space-y-4">
        <h2 className="text-xl font-semibold">How is it going?</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Project health">
          {HEALTH_KEYS.map((key) => (
            <Button
              key={key}
              type="button"
              role="radio"
              aria-checked={health === key}
              variant="outline"
              size="sm"
              className={cn(health === key && "border-foreground bg-accent")}
              onClick={() => setHealth(key)}
            >
              <span className={cn("mr-2 h-2 w-2 rounded-full", HEALTH[key].dot)} />
              {HEALTH[key].label}
            </Button>
          ))}
        </div>
        <div className="space-y-2">
          <Label htmlFor="update-note">What changed, and what is next?</Label>
          <Textarea id="update-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Button type="submit">Post update</Button>
      </form>

      <div>
        <h2 className="mb-4 text-xl font-semibold">History</h2>
        {updates.length === 0 ? (
          <p className="text-sm text-muted-foreground">No updates yet. Your latest one shows on lists and the dashboard.</p>
        ) : (
          <ol className="divide-y rounded-lg border">
            {updates.map((update) => (
              <li key={update.id} className="p-4">
                <div className="flex items-center gap-2">
                  <HealthBadge health={update.health} />
                  <time
                    className="text-xs text-muted-foreground"
                    dateTime={update.createdAt}
                    title={format(new Date(update.createdAt), "PPp")}
                  >
                    {formatDistanceToNow(new Date(update.createdAt), { addSuffix: true })}
                  </time>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto h-8 w-8"
                    aria-label="Delete update"
                    onClick={() => updateProject(project.id, { updates: updates.filter((u) => u.id !== update.id) })}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>
                {update.note && <p className="mt-2 whitespace-pre-wrap text-sm">{update.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
