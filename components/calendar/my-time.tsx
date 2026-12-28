"use client"

import { useEffect, useState } from "react"
import { addDays, format, isSameDay, startOfDay } from "date-fns"
import { ChevronLeft, ChevronRight, Loader2, Settings2 } from "lucide-react"
import { BusyDialog } from "@/components/calendar/busy-dialog"
import { CalendarSettings } from "@/components/calendar/calendar-settings"
import { Goals } from "@/components/calendar/goals"
import { TimeGrid } from "@/components/calendar/time-grid"
import { NpaoReview } from "@/components/npao/npao-review"
import { Button } from "@/components/ui/button"
import { useCloud } from "@/context/cloud-context"
import { usePlanner } from "@/context/planner-context"
import { useTasks } from "@/context/task-context"
import { formatMinutes } from "@/lib/npao"
import { freeTime, waitingOn, type BusyTime } from "@/lib/planner"

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function MyTime() {
  const planner = usePlanner()
  const { ranked, schedule, blocks, problems, isPlanning, planNow, hours, hoursSet, feeds, failedFeeds, loadFeeds, busyBetween, now } = planner
  const { tasks } = useTasks()
  const { isLoading } = useCloud()
  const [from, setFrom] = useState(() => startOfDay(new Date()))
  const [settings, setSettings] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [picking, setPicking] = useState<Date | BusyTime | null>(null)

  const feedIds = feeds.map((f) => f.id).join()
  useEffect(() => {
    if (!isLoading && feedIds) void loadFeeds()
  }, [isLoading, feedIds, loadFeeds])

  const guessed = ranked.filter((r) => r.guessed).length
  const waiting = waitingOn(ranked, tasks).size
  const noRoom = (schedule?.noRoom ?? []).filter((id) => ranked.some((r) => r.task.id === id)).length
  const { clashes, missed, unplanned } = problems
  const changes = schedule
    ? [
        clashes.length > 0 && `${count(clashes.length, "planned block clashes", "planned blocks clash")} with your calendar`,
        missed.length > 0 && `${count(missed.length, "task was", "tasks were")} not finished in the time planned`,
        unplanned.length > 0 && `${count(unplanned.length, "task needs", "tasks need")} time`,
      ].filter(Boolean)
    : []

  // Free time in the days on screen, after your calendar and the plan.
  const start = from < now ? now : from
  const end = addDays(from, 7)
  const taken = [...busyBetween(start, end), ...blocks.map((b) => ({ start: new Date(b.start), end: new Date(b.end) }))]
  const free = end > now ? freeTime(hours, taken, start, end).reduce((sum, s) => sum + (s.end.getTime() - s.start.getTime()) / 60_000, 0) : 0

  return (
    <div className="space-y-6">
      <Goals />

      <section aria-label="Plan" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => (hoursSet ? void planNow() : setSettings(true))} disabled={isPlanning || ranked.length === 0}>
            {isPlanning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {!hoursSet ? "Set my hours" : schedule ? "Plan again" : "Plan my time"}
          </Button>
          {guessed > 0 && (
            <Button variant="outline" onClick={() => setReviewing(true)}>
              Check {count(guessed, "guess", "guesses")}
            </Button>
          )}
          <Button variant="outline" onClick={() => setSettings(true)}>
            <Settings2 className="mr-2 h-4 w-4" />
            Hours and calendars
          </Button>
        </div>
        <div className="space-y-1 text-sm" aria-live="polite">
          {ranked.length === 0 && <p className="text-muted-foreground">You have no open tasks to plan. Add some and come back.</p>}
          {!hoursSet && ranked.length > 0 && <p className="text-muted-foreground">Start by saying when you can work. Then Macrum fills in the week.</p>}
          {changes.length > 0 && <p className="font-medium text-amber-800 dark:text-amber-300">{changes.join(". ")}. Plan again to fix it.</p>}
          {noRoom > 0 && (
            <p className="font-medium text-red-700 dark:text-red-300">
              {count(noRoom, "task does", "tasks do")} not fit in your free time. Give yourself more hours, or cut something.
            </p>
          )}
          {waiting > 0 && <p className="text-muted-foreground">{count(waiting, "task waits", "tasks wait")} for an agent, so there is no time planned yet.</p>}
          {failedFeeds.length > 0 && <p className="text-destructive">{failedFeeds.map((f) => f.name).join(" and ")} could not be read. Free time may be wrong.</p>}
        </div>
      </section>

      <section aria-label="Week" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous 7 days" onClick={() => setFrom(addDays(from, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => setFrom(startOfDay(new Date()))}>
            Today
          </Button>
          <Button variant="outline" size="icon" aria-label="Next 7 days" onClick={() => setFrom(addDays(from, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-1 text-lg font-semibold" aria-live="polite">
            {isSameDay(from, new Date()) ? "Next 7 days" : `${format(from, "MMM d")} to ${format(addDays(from, 6), "MMM d")}`}
          </h2>
          <p className="text-sm text-muted-foreground md:ml-auto">{formatMinutes(Math.floor(free / 15) * 15)} still free</p>
        </div>
        <TimeGrid from={from} onPickTime={setPicking} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p className="hidden md:block">Drag a block to move it. It then stays put when you plan again.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const at = new Date(from < now ? now : from)
              at.setHours(isSameDay(at, now) ? now.getHours() + 1 : 9, 0, 0, 0)
              setPicking(at)
            }}
          >
            Block out time
          </Button>
        </div>
      </section>

      <CalendarSettings open={settings} onOpenChange={setSettings} />
      <NpaoReview open={reviewing} onOpenChange={setReviewing} />
      <BusyDialog at={picking} onClose={() => setPicking(null)} />
    </div>
  )
}
