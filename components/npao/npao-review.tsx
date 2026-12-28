"use client"

import { useEffect, useState } from "react"
import { NpaoSelect, TimeSelect } from "@/components/npao/npao-fields"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useBusinesses } from "@/context/business-context"
import { usePlanner, useSortTasks } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { NPAO, formatMinutes, type Npao } from "@/lib/npao"

interface NpaoReviewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The NPAO agent's guesses, to agree with or correct. */
export function NpaoReview({ open, onOpenChange }: NpaoReviewProps) {
  const { ranked, guesses } = usePlanner()
  const { getProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const sortTasks = useSortTasks()
  const [changes, setChanges] = useState<Record<string, { npao?: Npao; minutes?: number }>>({})
  useEffect(() => {
    if (open) setChanges({})
  }, [open])

  const rows = ranked.filter((r) => r.guessed)
  const change = (id: string, next: { npao?: Npao; minutes?: number }) =>
    setChanges((prev) => ({ ...prev, [id]: { ...prev[id], ...next } }))
  const total = rows.reduce((sum, r) => sum + (changes[r.task.id]?.minutes ?? r.minutes), 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col gap-0 p-0">
        <DialogHeader className="border-b p-6 pb-4 text-left">
          <DialogTitle>Check the NPAO agent&apos;s guesses</DialogTitle>
          <DialogDescription>
            Work is done in this order: Necessity, Anxiety, Priority, Opportunity. Fix what is wrong. It learns your times from
            similar tasks.
          </DialogDescription>
          <dl className="grid gap-x-6 gap-y-1 pt-2 text-sm sm:grid-cols-2">
            {NPAO.map((c) => (
              <div key={c.value} className="flex gap-2">
                <dt className="font-medium">{c.label}</dt>
                <dd className="text-muted-foreground">{c.hint}</dd>
              </div>
            ))}
          </dl>
        </DialogHeader>
        <ul className="flex-1 divide-y overflow-y-auto px-6">
          {rows.map(({ task, category, minutes }) => {
            const project = getProject(task.projectId)
            const company = project && getBusiness(project.businessId)
            return (
              <li key={task.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-muted-foreground">{[company?.name, project?.name].filter(Boolean).join(" / ")}</p>
                  <p className="text-xs text-muted-foreground">{task.npao ? "You picked the category" : guesses.get(task.id)?.why}</p>
                </div>
                <div className="flex gap-2">
                  <NpaoSelect
                    label={`Category of ${task.title}`}
                    value={changes[task.id]?.npao ?? category}
                    onChange={(npao) => change(task.id, { npao })}
                  />
                  <TimeSelect
                    label={`Time for ${task.title}`}
                    value={changes[task.id]?.minutes ?? minutes}
                    onChange={(value) => change(task.id, { minutes: value })}
                  />
                </div>
              </li>
            )
          })}
          {rows.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">Nothing left to check.</li>}
        </ul>
        <DialogFooter className="items-center gap-2 border-t p-4 sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {rows.length} {rows.length === 1 ? "task" : "tasks"}, {formatMinutes(total)} of work
          </p>
          <Button
            disabled={rows.length === 0}
            onClick={() => {
              sortTasks(
                rows.map(({ task, category, minutes }) => ({
                  id: task.id,
                  npao: changes[task.id]?.npao ?? category,
                  minutes: changes[task.id]?.minutes ?? minutes,
                })),
              )
              onOpenChange(false)
            }}
          >
            Looks right, save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
