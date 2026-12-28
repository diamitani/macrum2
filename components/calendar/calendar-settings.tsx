"use client"

import { useEffect, useState } from "react"
import { Loader2, Trash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { fetchFeed, usePlanner } from "@/context/planner-context"
import { feedUrl } from "@/lib/feed-url"
import type { Hours } from "@/lib/planner"
import { generateId } from "@/lib/utils"

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
/** Monday first. */
const ORDER = [1, 2, 3, 4, 5, 6, 0]

const nameFor = (url: URL) =>
  url.hostname.includes("google") ? "Google Calendar" : url.hostname.includes("icloud") ? "iCloud Calendar" : "Outlook Calendar"

export function CalendarSettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { hours, feeds, failedFeeds, saveCalendarItem, deleteCalendarItem, loadFeeds } = usePlanner()
  const [draft, setDraft] = useState<Hours>(hours)
  const [address, setAddress] = useState("")
  const [error, setError] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  useEffect(() => {
    if (open) setDraft(hours)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const setDay = (day: number, change: Partial<Hours["days"][number]>) =>
    setDraft((prev) => ({ ...prev, days: prev.days.map((d, i) => (i === day ? { ...d, ...change } : d)) }))
  const wrong = draft.days.some((d) => d.on && (!d.start || !d.end || d.end <= d.start))
  const noDays = draft.days.every((d) => !d.on)

  const connect = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    const url = feedUrl(address)
    if (!url) {
      setError("That is not a private address from Google, Outlook or iCloud. See the steps below.")
      return
    }
    if (feeds.some((f) => f.url === url.toString())) {
      setError("That calendar is already connected.")
      return
    }
    setIsAdding(true)
    try {
      await fetchFeed(url.toString())
      saveCalendarItem({ id: generateId(), type: "feed", name: nameFor(url), url: url.toString() })
      setAddress("")
      setTimeout(() => void loadFeeds(), 0)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That calendar did not open. Try again.")
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>Your time</DialogTitle>
          <DialogDescription>When you can work, and what is already taken.</DialogDescription>
        </DialogHeader>

        <section aria-labelledby="work-hours" className="space-y-3">
          <h3 id="work-hours" className="font-semibold">
            Hours you can work on this
          </h3>
          <ul className="space-y-1">
            {ORDER.map((day) => {
              const own = draft.days[day]
              return (
                <li key={day} className="flex min-h-10 flex-wrap items-center gap-2 text-sm">
                  <label className="flex w-32 cursor-pointer items-center gap-2">
                    <Checkbox checked={own.on} onCheckedChange={(on) => setDay(day, { on: on === true })} />
                    {DAYS[day]}
                  </label>
                  {own.on ? (
                    <>
                      <Input type="time" step={900} aria-label={`${DAYS[day]} from`} className="h-9 w-[7.5rem]" value={own.start} onChange={(e) => setDay(day, { start: e.target.value })} />
                      to
                      <Input type="time" step={900} aria-label={`${DAYS[day]} until`} className="h-9 w-[7.5rem]" value={own.end} onChange={(e) => setDay(day, { end: e.target.value })} />
                    </>
                  ) : (
                    <span className="text-muted-foreground">Off</span>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Label htmlFor="max-hours">Plan at most</Label>
            <select
              id="max-hours"
              value={draft.maxHours}
              onChange={(e) => setDraft({ ...draft, maxHours: Number(e.target.value) })}
              className="h-9 rounded-md border bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "hour" : "hours"}
                </option>
              ))}
            </select>
            a day, so there is room for surprises
          </div>
          {wrong && <p className="text-sm text-destructive">Each day has to end after it starts.</p>}
          {noDays && <p className="text-sm text-destructive">Turn on at least one day.</p>}
          <Button
            disabled={wrong || noDays}
            onClick={() => {
              saveCalendarItem(draft)
              onOpenChange(false)
            }}
          >
            Save hours
          </Button>
        </section>

        <section aria-labelledby="calendars" className="space-y-3 border-t pt-5">
          <h3 id="calendars" className="font-semibold">
            Calendars
          </h3>
          <p className="text-sm text-muted-foreground">
            Macrum reads your events so it does not plan over them. It never changes your calendar, and agents and Claude cannot
            see it.
          </p>
          {feeds.length > 0 && (
            <ul className="divide-y rounded-md border">
              {feeds.map((feed) => (
                <li key={feed.id} className="flex items-center gap-2 py-1 pl-3 pr-1 text-sm">
                  <span className="flex-1">
                    {feed.name}
                    {failedFeeds.includes(feed) && <span className="block text-xs text-destructive">Could not be read last time</span>}
                  </span>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${feed.name}`} onClick={() => deleteCalendarItem(feed.id)}>
                    <Trash className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={connect} className="space-y-2">
            <Label htmlFor="feed-address">Private calendar address</Label>
            <div className="flex gap-2">
              <Input
                id="feed-address"
                value={address}
                autoComplete="off"
                spellCheck={false}
                placeholder="https://calendar.google.com/calendar/ical/..."
                aria-describedby={error ? "feed-error" : undefined}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Button type="submit" variant="outline" disabled={!address.trim() || isAdding}>
                {isAdding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Connect
              </Button>
            </div>
            {error && (
              <p id="feed-error" role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Where do I find it?</summary>
            <dl className="mt-2 space-y-2 text-muted-foreground">
              <div>
                <dt className="font-medium text-foreground">Google</dt>
                <dd>
                  On a computer: Google Calendar, Settings, pick your calendar on the left, Integrate calendar, copy &ldquo;Secret
                  address in iCal format&rdquo;.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Outlook</dt>
                <dd>Outlook on the web: Settings, Calendar, Shared calendars, Publish a calendar, copy the ICS link.</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">iCloud</dt>
                <dd>Calendar app: share the calendar as a Public Calendar and copy the link.</dd>
              </div>
            </dl>
            <p className="mt-2 text-muted-foreground">Anyone with this address can read that calendar, so treat it like a password.</p>
          </details>
        </section>
      </DialogContent>
    </Dialog>
  )
}
