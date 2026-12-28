"use client"

import { useEffect, useState } from "react"
import { StatusPageView } from "@/components/status-page-view"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { displayName, useAuth } from "@/context/auth-context"
import type { Business } from "@/context/business-context"
import { useProjects } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { currentHealth } from "@/lib/health"
import { randomToken } from "@/lib/random-token"
import { projectProgress } from "@/lib/sides"
import type { StatusSnapshot } from "@/lib/status-page"
import { supabase } from "@/lib/supabase"

const STAGES: Record<string, string> = {
  planning: "Planning",
  "in-progress": "In progress",
  "in-review": "In review",
  completed: "Completed",
}
interface Share {
  token: string
  active: boolean
  published_at: string
  snapshot: StatusSnapshot
}

/** Builds a client's status page. Nothing is visible to them until you publish, and only what the preview shows. */
export function StatusPagePublisher({ company }: { company: Business }) {
  const { user } = useAuth()
  const { projects } = useProjects()
  const { tasks } = useTasks()
  const [share, setShare] = useState<Share | null | undefined>(undefined)
  const [from, setFrom] = useState(displayName(user))
  const [message, setMessage] = useState("")
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    let current = true
    supabase()
      .from("macrum_shares")
      .select("token, active, published_at, snapshot")
      .eq("business_id", company.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!current) return
        if (error) {
          toast({ title: "Could not load the status page", description: "Reload and try again.", variant: "destructive" })
          return
        }
        setShare(data as Share | null)
        if (data) {
          setFrom(data.snapshot.from)
          setMessage(data.snapshot.message)
        }
      })
    return () => {
      current = false
    }
  }, [company.id])

  const mine = projects.filter((p) => p.businessId === company.id)
  const noteFor = (id: string) => notes[id] ?? mine.find((p) => p.id === id)?.updates?.[0]?.note ?? ""
  const snapshot: StatusSnapshot = {
    company: company.name,
    from: from.trim(),
    message: message.trim(),
    projects: mine
      .filter((p) => !hidden.has(p.id))
      .map((p) => {
        const { done, total } = projectProgress(p, tasks)
        return {
          name: p.name,
          stage: STAGES[p.status] ?? p.status,
          health: p.status === "completed" ? undefined : (currentHealth(p) ?? undefined),
          note: noteFor(p.id).trim(),
          due: p.dueDate || undefined,
          done,
          total,
        }
      }),
  }

  const save = async (changes: { token: string; active: boolean; snapshot: StatusSnapshot }, done: string) => {
    setIsBusy(true)
    const next = { ...changes, published_at: new Date().toISOString() }
    const { error } = await supabase()
      .from("macrum_shares")
      .upsert({ user_id: user?.id, business_id: company.id, ...next }, { onConflict: "user_id,business_id" })
    setIsBusy(false)
    if (error) {
      toast({ title: "That did not work", description: "Nothing changed. Try again.", variant: "destructive" })
      return
    }
    setShare(next)
    toast({ title: done })
  }

  if (share === undefined) return <p className="text-sm text-muted-foreground">Loading...</p>
  const live = share?.active === true
  const link = share ? `${window.location.origin}/s/${share.token}` : ""
  const publish = () => save({ token: share?.token ?? randomToken(), active: true, snapshot }, "Published")

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold">Status page for {company.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A private link you can send. Anyone with the link sees exactly what the preview shows, and nothing changes
            there until you publish again.
          </p>
        </div>
        {live && (
          <div className="space-y-3 rounded-lg border p-4">
            <Label htmlFor="share-link">Live link</Label>
            <div className="flex gap-2">
              <Input id="share-link" readOnly value={link} onFocus={(e) => e.target.select()} />
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(link)
                  toast({ title: "Link copied" })
                }}
              >
                Copy
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="ghost">
                <a href={link} target="_blank" rel="noreferrer">
                  Open
                </a>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={isBusy}
                onClick={() =>
                  save({ token: randomToken(), active: true, snapshot: share.snapshot }, "New link made. The old one no longer works.")
                }
              >
                Replace link
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={isBusy}
                onClick={() => save({ token: share.token, active: false, snapshot: share.snapshot }, "Link turned off")}
              >
                Turn off
              </Button>
            </div>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="share-from">From</Label>
          <Input id="share-from" maxLength={80} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="share-message">Message (optional)</Label>
          <Textarea
            id="share-message"
            maxLength={2000}
            placeholder="What got done, what is next, what you need from them"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium">Projects to show</legend>
          {mine.length === 0 && <p className="text-sm text-muted-foreground">Add a project first.</p>}
          {mine.map((project) => {
            const shown = !hidden.has(project.id)
            return (
              <div key={project.id} className="space-y-2">
                <Label className="flex items-center gap-2 font-normal">
                  <Checkbox
                    checked={shown}
                    onCheckedChange={() =>
                      setHidden((prev) => {
                        const next = new Set(prev)
                        if (!next.delete(project.id)) next.add(project.id)
                        return next
                      })
                    }
                  />
                  {project.name}
                </Label>
                {shown && (
                  <Textarea
                    aria-label={`What to say about ${project.name}`}
                    rows={2}
                    maxLength={2000}
                    placeholder="What to say about this project"
                    value={noteFor(project.id)}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [project.id]: e.target.value }))}
                  />
                )}
              </div>
            )
          })}
        </fieldset>
        <Button onClick={publish} disabled={isBusy || snapshot.projects.length === 0}>
          {isBusy ? "Saving..." : live ? "Publish update" : "Publish"}
        </Button>
      </div>
      <section aria-label="Preview" className="self-start rounded-lg border bg-background p-6">
        <p className="mb-6 text-sm text-muted-foreground">Preview</p>
        <StatusPageView snapshot={snapshot} embedded />
      </section>
    </div>
  )
}
