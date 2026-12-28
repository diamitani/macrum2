"use client"

import { useRef, useState } from "react"
import { addDays, addMinutes, differenceInMinutes, format, isSameDay, isToday, startOfDay } from "date-fns"
import { Lock } from "lucide-react"
import { NpaoLetter } from "@/components/npao/npao-fields"
import { useOpenTask } from "@/components/tasks/fields"
import { useBusinesses } from "@/context/business-context"
import { usePlanner } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { npaoInfo } from "@/lib/npao"
import { toSpan, type Block, type BusyEvent, type BusyTime } from "@/lib/planner"
import { parseDate, sideOf } from "@/lib/sides"
import { cn } from "@/lib/utils"

const HOUR = 52
const TONE = {
  portfolio: "border-blue-300 bg-blue-100 text-blue-950 hover:bg-blue-200 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-50",
  client: "border-emerald-300 bg-emerald-100 text-emerald-950 hover:bg-emerald-200 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-50",
}

interface Entry {
  key: string
  start: Date
  end: Date
  busy?: BusyEvent
  block?: Block
  task?: Task
}
/** Side by side when things overlap. */
function lanes(entries: Entry[]): (Entry & { lane: number; of: number })[] {
  const result: (Entry & { lane: number; of: number })[] = []
  let cluster: (Entry & { lane: number; of: number })[] = []
  let clusterEnd = 0
  const close = () => {
    const of = Math.max(0, ...cluster.map((e) => e.lane)) + 1
    for (const entry of cluster) entry.of = of
    result.push(...cluster)
    cluster = []
  }
  for (const entry of [...entries].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (entry.start.getTime() >= clusterEnd) close()
    let lane = 0
    while (cluster.some((e) => e.lane === lane && e.end > entry.start)) lane++
    cluster.push({ ...entry, lane, of: 1 })
    clusterEnd = Math.max(clusterEnd, entry.end.getTime())
  }
  close()
  return result
}
const times = (start: Date, end: Date) => `${format(start, "h:mm")} to ${format(end, "h:mm a")}`

interface TimeGridProps {
  /** First day shown. */
  from: Date
  onPickTime: (at: Date | BusyTime) => void
}

/** Seven days of your time: what is taken, what is planned and what is free. */
export function TimeGrid({ from, onPickTime }: TimeGridProps) {
  const { blocks, busyBetween, hours, now, moveBlock, ranked } = usePlanner()
  const { tasks } = useTasks()
  const { getProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const openTask = useOpenTask()
  const grid = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null)
  const dragged = useRef(false)

  const first = startOfDay(from)
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i))
  const last = addDays(first, 7)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const category = new Map(ranked.map((r) => [r.task.id, r.category]))
  const entries: Entry[] = [
    ...busyBetween(first, last).map((busy, i) => ({ key: `busy-${i}`, start: busy.start, end: busy.end, busy })),
    ...blocks.map((block) => ({ key: block.id, ...toSpan(block), block, task: byId.get(block.taskId) })),
  ].filter((e) => e.start < last && e.end > first)
  const allDay = (e: Entry, day: Date) => e.start <= day && e.end >= addDays(day, 1)

  // Tall enough for your hours and everything that happens outside them.
  const on = hours.days.filter((d) => d.on)
  const timed = entries.filter((e) => !days.some((d) => allDay(e, d)))
  const firstHour = Math.min(9, ...on.map((d) => parseInt(d.start)), ...timed.map((e) => (isSameDay(e.start, e.end) ? e.start.getHours() : 0)))
  const lastHour = Math.max(
    17,
    ...on.map((d) => Math.ceil(parseInt(d.end) + parseInt(d.end.split(":")[1] || "0") / 60)),
    ...timed.map((e) => (isSameDay(e.start, e.end) ? e.end.getHours() + (e.end.getMinutes() > 0 ? 1 : 0) : 24)),
  )
  const height = (lastHour - firstHour) * HOUR
  const top = (date: Date) => (date.getHours() + date.getMinutes() / 60 - firstHour) * HOUR
  const clip = (value: number) => Math.min(height, Math.max(0, value))
  const hourLabel = (hour: number) => format(new Date(2000, 0, 1, hour), "h a")

  const due = (day: Date) => tasks.filter((t) => t.status !== "completed" && t.dueDate && isSameDay(parseDate(t.dueDate) ?? 0, day))
  const tone = (task?: Task) => {
    const company = getBusiness(getProject(task?.projectId ?? "")?.businessId ?? "")
    return TONE[company ? sideOf(company) : "portfolio"]
  }

  /** Where a dragged block would land, in steps of 15 minutes. */
  const landing = (block: Block, dx: number, dy: number) => {
    const width = (grid.current?.clientWidth ?? 7) / 7
    const { start, end } = toSpan(block)
    const dayIndex = days.findIndex((d) => isSameDay(d, start))
    const toDay = Math.min(6, Math.max(0, dayIndex + Math.round(dx / width)))
    const length = differenceInMinutes(end, start)
    const minute = start.getHours() * 60 + start.getMinutes() + Math.round(((dy / HOUR) * 60) / 15) * 15
    const day = new Date(days[toDay])
    day.setMinutes(Math.min(lastHour * 60 - length, Math.max(firstHour * 60, minute)))
    return day
  }

  const blockButton = (entry: Entry & { lane: number; of: number }, day: Date) => {
    const { block, task } = entry
    if (!block || !task) return null
    const moving = drag?.id === block.id && (drag.dx !== 0 || drag.dy !== 0)
    const tall = clip(top(entry.end) || height) - clip(top(entry.start))
    const over = entry.end <= now
    const kind = category.get(task.id)
    return (
      <button
        key={entry.key}
        type="button"
        aria-label={`${task.title}, ${format(entry.start, "EEEE")} ${times(entry.start, entry.end)}${kind ? `, ${npaoInfo(kind).label}` : ""}${block.pinned ? ", fixed" : ""}. Use the arrow keys to move it.`}
        title={`${task.title}\n${times(entry.start, entry.end)}`}
        className={cn(
          "absolute touch-none select-none overflow-hidden rounded-md border px-1.5 text-left text-xs leading-tight focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          tall < 34 ? "py-0.5" : "py-1",
          tone(task),
          over ? "opacity-60" : "cursor-grab",
          moving && "z-30 cursor-grabbing shadow-lg",
        )}
        style={{
          top: clip(top(entry.start)) + 1,
          height: Math.max(20, tall - 2),
          left: `calc(${(entry.lane / entry.of) * 100}% + 2px)`,
          width: `calc(${100 / entry.of}% - 4px)`,
          transform: moving ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || over) return
          dragged.current = false
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag({ id: block.id, x: e.clientX, y: e.clientY, dx: 0, dy: 0 })
        }}
        onPointerMove={(e) => {
          if (drag?.id !== block.id) return
          const dx = e.clientX - drag.x
          const dy = e.clientY - drag.y
          if (!dragged.current && Math.hypot(dx, dy) < 5) return
          dragged.current = true
          setDrag({ ...drag, dx, dy })
        }}
        onPointerUp={() => {
          if (drag?.id === block.id && dragged.current) moveBlock(block.id, landing(block, drag.dx, drag.dy))
          setDrag(null)
        }}
        onPointerCancel={() => setDrag(null)}
        onClick={() => {
          if (dragged.current) dragged.current = false
          else openTask(task.id)
        }}
        onKeyDown={(e) => {
          if (over) return
          const step = { ArrowUp: -15, ArrowDown: 15 }[e.key]
          const days = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
          if (!step && !days) return
          e.preventDefault()
          moveBlock(block.id, days ? addDays(entry.start, days) : addMinutes(entry.start, step!))
        }}
        data-day={format(day, "yyyy-MM-dd")}
      >
        <span className="flex items-start gap-1">
          {kind && <NpaoLetter value={kind} className="h-4 w-4 text-[10px]" />}
          <span className={cn("min-w-0 flex-1 font-medium", tall < 34 ? "truncate" : "line-clamp-2")}>{task.title}</span>
          {block.pinned && <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />}
        </span>
        {tall >= 48 && (
          <span className="mt-0.5 block truncate opacity-80">{times(moving ? landing(block, drag.dx, drag.dy) : entry.start, moving ? addMinutes(landing(block, drag.dx, drag.dy), differenceInMinutes(entry.end, entry.start)) : entry.end)}</span>
        )}
      </button>
    )
  }

  return (
    <>
      {/* Phone: a list for each day. */}
      <ol className="divide-y rounded-lg border md:hidden">
        {days.map((day) => {
          const own = entries.filter((e) => e.start < addDays(day, 1) && e.end > day).sort((a, b) => a.start.getTime() - b.start.getTime())
          return (
            <li key={day.toISOString()} className="p-3">
              <h3 className={cn("text-sm font-semibold", isToday(day) && "underline underline-offset-4")}>
                {isToday(day) ? "Today, " : ""}
                {format(day, "EEE, MMM d")}
              </h3>
              {due(day).length > 0 && <p className="mt-0.5 text-xs text-muted-foreground">Due: {due(day).map((t) => t.title).join(", ")}</p>}
              {own.length === 0 && <p className="mt-1 text-sm text-muted-foreground">Nothing planned</p>}
              <ul className="mt-2 space-y-1.5">
                {own.map((e) => (
                  <li key={e.key}>
                    <button
                      type="button"
                      disabled={!e.task && !e.busy?.item}
                      onClick={() => (e.task ? openTask(e.task.id) : e.busy?.item && onPickTime(e.busy.item))}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-md border px-2.5 py-2 text-left text-sm",
                        e.task ? tone(e.task) : "border-transparent bg-muted text-muted-foreground",
                      )}
                    >
                      {e.task && category.get(e.task.id) && <NpaoLetter value={category.get(e.task.id)!} />}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{e.task?.title ?? e.busy?.title}</span>
                        <span className="text-xs">{allDay(e, day) ? "All day" : times(e.start, e.end)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>

      <div className="hidden overflow-hidden rounded-lg border md:block">
        <div className="grid grid-cols-[3.5rem_1fr] border-b">
          <span className="border-r" />
          <div className="grid grid-cols-7 divide-x">
            {days.map((day) => (
              <div key={day.toISOString()} className="min-w-0 p-1.5">
                <h3 className="text-xs font-medium text-muted-foreground">
                  {format(day, "EEE")}{" "}
                  <span className={cn("ml-0.5 rounded-full px-1.5 py-0.5 text-sm font-semibold text-foreground", isToday(day) && "bg-foreground text-background")}>
                    {format(day, "d")}
                  </span>
                </h3>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {entries.filter((e) => e.busy && allDay(e, day)).map((e) => (
                    <li key={e.key} className="truncate rounded bg-muted px-1 text-muted-foreground" title={e.busy!.title}>
                      {e.busy!.title}
                    </li>
                  ))}
                  {due(day).map((task) => (
                    <li key={task.id}>
                      <button type="button" className="block w-full truncate rounded px-1 text-left hover:underline" title={`Due: ${task.title}`} onClick={() => openTask(task.id)}>
                        <span className="text-muted-foreground">Due</span> {task.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[3.5rem_1fr]">
          <div className="relative border-r" style={{ height }} aria-hidden>
            {Array.from({ length: lastHour - firstHour }, (_, i) => (
              <span key={i} className="absolute right-1.5 text-[11px] text-muted-foreground" style={{ top: i * HOUR + 2 }}>
                {hourLabel(firstHour + i)}
              </span>
            ))}
          </div>
          <div ref={grid} className="grid grid-cols-7 divide-x">
            {days.map((day) => {
              const own = hours.days[day.getDay()]
              const at = (time: string) => clip((parseInt(time) + parseInt(time.split(":")[1] || "0") / 60 - firstHour) * HOUR)
              const dayEntries = entries.filter((e) => e.start < addDays(day, 1) && e.end > day && !allDay(e, day))
              return (
                <div
                  key={day.toISOString()}
                  role="group"
                  aria-label={format(day, "EEEE, MMMM d")}
                  className="relative bg-muted/60"
                  style={{ height }}
                  onDoubleClick={(e) => {
                    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.open) return
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
                    onPickTime(addMinutes(day, firstHour * 60 + Math.floor(((y / HOUR) * 60) / 30) * 30))
                  }}
                >
                  {own.on && <span data-open="1" className="absolute inset-x-0 bg-background" style={{ top: at(own.start), height: at(own.end) - at(own.start) }} />}
                  {Array.from({ length: lastHour - firstHour - 1 }, (_, i) => (
                    <span key={i} className="pointer-events-none absolute inset-x-0 border-t border-border/70" style={{ top: (i + 1) * HOUR }} />
                  ))}
                  {lanes(dayEntries.map((e) => ({ ...e, start: e.start < day ? day : e.start, end: e.end > addDays(day, 1) ? addMinutes(addDays(day, 1), -1) : e.end }))).map((entry) => {
                    if (entry.block) return blockButton(entry, day)
                    const box = {
                      top: clip(top(entry.start)) + 1,
                      height: Math.max(18, clip(top(entry.end)) - clip(top(entry.start)) - 2),
                      left: `calc(${(entry.lane / entry.of) * 100}% + 2px)`,
                      width: `calc(${100 / entry.of}% - 4px)`,
                    }
                    const look =
                      "absolute overflow-hidden rounded-md bg-slate-200 px-1.5 py-0.5 text-left text-xs leading-tight text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    return entry.busy?.item ? (
                      <button key={entry.key} type="button" className={cn(look, "hover:bg-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-slate-700")} style={box} title={`${entry.busy.title}\n${times(entry.start, entry.end)}`} onClick={() => onPickTime(entry.busy!.item!)}>
                        {entry.busy.title}
                      </button>
                    ) : (
                      <div key={entry.key} className={look} style={box} title={`${entry.busy?.title}\n${times(entry.start, entry.end)}`}>
                        {entry.busy?.title}
                      </div>
                    )
                  })}
                  {isToday(day) && top(now) >= 0 && top(now) <= height && (
                    <span className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-600" style={{ top: top(now) }} aria-hidden />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}
