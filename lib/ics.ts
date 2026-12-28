import ICAL from "ical.js"

/** Reads a calendar file and lists the times it marks as busy, with repeating events written out. */
export interface FeedEvent {
  title: string
  /** With a time zone ("...Z") or, for whole days and events without a zone, as local time. */
  start: string
  end: string
}
const MAX_EVENTS = 5000
const MAX_STEPS = 200_000

export function readCalendar(text: string, from: Date, to: Date): FeedEvent[] {
  const calendar = new ICAL.Component(ICAL.parse(text))
  if (calendar.name !== "vcalendar") throw new Error("Not a calendar")
  for (const zone of calendar.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(zone)

  const found: FeedEvent[] = []
  let steps = 0
  const show = (time: ICAL.Time) => {
    const local = time.isDate || time.zone === ICAL.Timezone.localTimezone
    if (!local) return time.toJSDate().toISOString()
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${time.year}-${pad(time.month)}-${pad(time.day)}T${pad(time.hour)}:${pad(time.minute)}:00`
  }
  const add = (event: ICAL.Event, start: ICAL.Time, end: ICAL.Time) => {
    const part = event.component
    // "Free" events and cancelled ones do not take time.
    if (part.getFirstPropertyValue("transp") === "TRANSPARENT" || part.getFirstPropertyValue("status") === "CANCELLED") return
    if (end.toJSDate() <= from || start.toJSDate() >= to || end.compare(start) <= 0 || found.length >= MAX_EVENTS) return
    found.push({ title: String(event.summary || "Busy").slice(0, 200), start: show(start), end: show(end) })
  }

  const groups = new Map<string, ICAL.Component[]>()
  calendar.getAllSubcomponents("vevent").forEach((part, index) => {
    const uid = String(part.getFirstPropertyValue("uid") ?? index)
    groups.set(uid, [...(groups.get(uid) ?? []), part])
  })
  for (const parts of groups.values()) {
    try {
      const changed = parts.filter((p) => p.hasProperty("recurrence-id"))
      const masters = parts.filter((p) => !p.hasProperty("recurrence-id"))
      if (masters.length === 0) {
        for (const part of changed) {
          const event = new ICAL.Event(part, { exceptions: [] })
          add(event, event.startDate, event.endDate)
        }
      }
      for (const master of masters) {
        const event = new ICAL.Event(master, { exceptions: changed })
        if (!event.isRecurring()) {
          add(event, event.startDate, event.endDate)
          continue
        }
        const dates = event.iterator()
        for (let next = dates.next(); next && steps < MAX_STEPS; next = dates.next()) {
          steps++
          if (next.toJSDate() >= to) break
          const one = event.getOccurrenceDetails(next)
          add(one.item, one.startDate, one.endDate)
        }
      }
    } catch (error) {
      // One odd event should not hide the rest.
      console.error("calendar event skipped:", error instanceof Error ? error.message : "unknown")
    }
  }
  return found
}
