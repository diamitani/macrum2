"use client"

import { useEffect, useState } from "react"
import { addMinutes, format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usePlanner } from "@/context/planner-context"
import type { BusyTime } from "@/lib/planner"
import { generateId } from "@/lib/utils"

/** Marks time as taken, so nothing is planned there. `at` is where you clicked, or the entry to change. */
export function BusyDialog({ at, onClose }: { at: Date | BusyTime | null; onClose: () => void }) {
  const { saveCalendarItem, deleteCalendarItem } = usePlanner()
  const existing = at && !(at instanceof Date) ? at : undefined
  const [title, setTitle] = useState("")
  const [date, setDate] = useState("")
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [weekly, setWeekly] = useState(false)
  useEffect(() => {
    if (!at) return
    const from = at instanceof Date ? at : new Date(at.start)
    const to = at instanceof Date ? addMinutes(at, 60) : new Date(at.end)
    setTitle(existing?.title ?? "")
    setDate(format(from, "yyyy-MM-dd"))
    setStart(format(from, "HH:mm"))
    setEnd(format(to, "HH:mm") <= format(from, "HH:mm") ? "23:59" : format(to, "HH:mm"))
    setWeekly(existing?.weekly ?? false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])
  const ready = Boolean(date && start && end > start)

  return (
    <Dialog open={at !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!ready) return
            saveCalendarItem({
              id: existing?.id ?? generateId(),
              type: "busy",
              title: title.trim() || "Busy",
              start: new Date(`${date}T${start}`).toISOString(),
              end: new Date(`${date}T${end}`).toISOString(),
              weekly,
            })
            onClose()
          }}
        >
          <DialogHeader className="text-left">
            <DialogTitle>{existing ? "Edit busy time" : "Block out time"}</DialogTitle>
            <DialogDescription>Nothing gets planned here.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="busy-title">What is it?</Label>
              <Input id="busy-title" value={title} maxLength={120} placeholder="Gym" onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-2">
                <Label htmlFor="busy-date">Day</Label>
                <Input id="busy-date" type="date" className="w-40" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="busy-start">From</Label>
                <Input id="busy-start" type="time" className="w-[7.5rem]" value={start} onChange={(e) => setStart(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="busy-end">Until</Label>
                <Input id="busy-end" type="time" className="w-[7.5rem]" value={end} onChange={(e) => setEnd(e.target.value)} required />
              </div>
            </div>
            {date && start && end && end <= start && <p className="text-sm text-destructive">It has to end after it starts.</p>}
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={weekly} onCheckedChange={(on) => setWeekly(on === true)} />
              Every week
            </label>
          </div>
          <DialogFooter className="gap-2">
            {existing && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                onClick={() => {
                  deleteCalendarItem(existing.id)
                  onClose()
                }}
              >
                Delete
              </Button>
            )}
            <Button type="submit" disabled={!ready}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
