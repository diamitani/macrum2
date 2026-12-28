import { addDays, addMinutes, differenceInMinutes, endOfDay, format, startOfDay } from "date-fns"
import { rankTasks, type Ranked } from "@/lib/npao"
import { parseDate } from "@/lib/sides"
import { ancestors } from "@/lib/tasks"
import { generateId } from "@/lib/utils"
import type { Project } from "@/context/project-context"
import type { Task } from "@/context/task-context"

/** Finds your free time and puts tasks in it. Pure functions: no screen, no saving. */

export interface Goal {
  id: string
  title: string
  deadline: string
  /** The goal is reached when every task in these projects is done. */
  projectIds: string[]
  createdAt: string
  updatedAt: string
}
export interface Block {
  id: string
  taskId: string
  start: string
  end: string
  /** You moved it yourself, so planning again leaves it alone. */
  pinned?: boolean
}
/** One record per account. */
export interface Schedule {
  id: "schedule"
  blocks: Block[]
  madeAt: string
  /** Tasks that did not fit anywhere last time. */
  noRoom: string[]
}

export interface DayHours {
  on: boolean
  start: string
  end: string
}
export interface Hours {
  id: "hours"
  type: "hours"
  /** Sunday first. */
  days: DayHours[]
  /** Most planned work in one day, in hours. */
  maxHours: number
}
export interface BusyTime {
  id: string
  type: "busy"
  title: string
  start: string
  end: string
  weekly?: boolean
}
export interface Feed {
  id: string
  type: "feed"
  name: string
  /** Private address from Google, Outlook or iCloud. Agent keys cannot read it. */
  url: string
}
export type CalendarItem = Hours | BusyTime | Feed

export const DEFAULT_HOURS: Hours = {
  id: "hours",
  type: "hours",
  days: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ on: d > 0 && d < 6, start: "09:00", end: "17:00" })),
  maxHours: 4,
}

export interface Span {
  start: Date
  end: Date
}
export interface BusyEvent extends Span {
  title: string
  /** Set for times added in Macrum, which can be edited here. */
  item?: BusyTime
}

const SMALLEST = 30
const LONGEST = 120
const minutesIn = (span: Span) => differenceInMinutes(span.end, span.start)
const dayKey = (date: Date) => format(date, "yyyy-MM-dd")
const at = (day: Date, time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  const date = startOfDay(day)
  date.setHours(hours || 0, minutes || 0, 0, 0)
  return date
}
export const toSpan = (block: { start: string; end: string }): Span => ({ start: new Date(block.start), end: new Date(block.end) })
export const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end

export function nextQuarter(now: Date): Date {
  const date = new Date(now)
  date.setMinutes(Math.ceil((date.getMinutes() + (date.getSeconds() > 0 ? 1 : 0)) / 15) * 15, 0, 0)
  return date
}

/** Times you marked as taken in Macrum, with weekly ones repeated. */
export function expandBusy(items: BusyTime[], from: Date, to: Date): BusyEvent[] {
  return items.flatMap((item) => {
    const first = toSpan(item)
    if (Number.isNaN(first.start.getTime()) || first.end <= first.start) return []
    if (!item.weekly) return first.start < to && first.end > from ? [{ ...first, title: item.title, item }] : []
    const found: BusyEvent[] = []
    const skip = Math.max(0, Math.floor((from.getTime() - first.end.getTime()) / (7 * 86_400_000)))
    for (let week = skip; ; week++) {
      const span = { start: addDays(first.start, week * 7), end: addDays(first.end, week * 7) }
      if (span.start >= to) return found
      if (span.end > from) found.push({ ...span, title: item.title, item })
    }
  })
}

/** Your working hours with everything already taken cut out. */
export function freeTime(hours: Hours, busy: Span[], from: Date, to: Date): Span[] {
  const free: Span[] = []
  const taken = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime())
  for (let day = startOfDay(from); day < to; day = addDays(day, 1)) {
    const own = hours.days[day.getDay()]
    if (!own?.on) continue
    let start = at(day, own.start)
    const end = at(day, own.end)
    if (start < from) start = from
    for (const event of taken) {
      if (event.end <= start) continue
      if (event.start >= end) break
      if (event.start > start) free.push({ start, end: event.start })
      if (event.end > start) start = event.end
    }
    const last = end < to ? end : to
    if (start < last) free.push({ start, end: last })
  }
  return free
}

/** The day a task really has to be done: its own date, its parents', its goals' and that of anything waiting for it. */
function realDeadlines(tasks: Task[], goals: Goal[]): Map<string, Date> {
  const found = new Map<string, Date>()
  const lower = (id: string, date: Date | null) => {
    if (!date) return false
    const current = found.get(id)
    if (current && current <= date) return false
    found.set(id, date)
    return true
  }
  const end = (value?: string) => {
    const date = parseDate(value)
    return date && endOfDay(date)
  }
  const open = tasks.filter((t) => t.status !== "completed")
  for (const task of open) {
    for (const t of [task, ...ancestors(tasks, task)]) lower(task.id, end(t.dueDate))
    for (const goal of goals) if (goal.projectIds.includes(task.projectId)) lower(task.id, end(goal.deadline))
  }
  for (let changed = true, round = 0; changed && round < open.length; round++) {
    changed = false
    for (const task of open) {
      for (const id of task.dependsOn ?? []) if (lower(id, found.get(task.id) ?? null)) changed = true
    }
  }
  return found
}

export interface PlanInput {
  tasks: Task[]
  projects: Project[]
  goals: Goal[]
  hours: Hours
  busy: Span[]
  /** The plan so far. Blocks you moved, and one you are in the middle of, stay. */
  blocks: Block[]
  now: Date
}
export interface Plan {
  blocks: Block[]
  noRoom: string[]
}

/** How far ahead to plan: eight weeks, or past the last goal, and never more than half a year. */
export function horizon(goals: Goal[], now: Date): Date {
  const last = Math.max(addDays(now, 56).getTime(), ...goals.map((g) => (parseDate(g.deadline) ? addDays(parseDate(g.deadline)!, 14).getTime() : 0)))
  return new Date(Math.min(last, addDays(now, 182).getTime()))
}

/** Open tasks that wait for something you cannot plan: an agent's task, or a loop. */
export function waitingOn(ranked: Ranked[], tasks: Task[]): Map<string, Task> {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const mine = new Set(ranked.map((r) => r.task.id))
  const waiting = new Map<string, Task>()
  for (let changed = true; changed; ) {
    changed = false
    for (const { task } of ranked) {
      if (waiting.has(task.id)) continue
      const blocker = (task.dependsOn ?? [])
        .map((id) => byId.get(id))
        .find((t) => t && t.status !== "completed" && (!mine.has(t.id) || waiting.has(t.id)))
      if (blocker) {
        waiting.set(task.id, blocker)
        changed = true
      }
    }
  }
  return waiting
}

export function planTime({ tasks, projects, goals, hours, busy, blocks, now }: PlanInput): Plan {
  const ranked = rankTasks(tasks, projects)
  const waiting = waitingOn(ranked, tasks)
  const todo = ranked.filter((r) => !waiting.has(r.task.id))
  const byId = new Map(todo.map((r) => [r.task.id, r]))
  const deadlines = realDeadlines(tasks, goals)
  const from = nextQuarter(now)
  const to = horizon(goals, now)

  const past = blocks.filter((b) => new Date(b.end) <= now && new Date(b.end) > addDays(now, -14))
  const kept = blocks.filter((b) => byId.has(b.taskId) && new Date(b.end) > now && (b.pinned || new Date(b.start) <= now))
  const free = freeTime(hours, [...busy, ...kept.map(toSpan)], from, to)
  const keptMinutes = new Map<string, number>()
  const keptPerDay = new Map<string, number>()
  const keptEnd = new Map<string, Date>()
  for (const block of kept) {
    const span = toSpan(block)
    const left = minutesIn({ start: span.start < now ? now : span.start, end: span.end })
    keptMinutes.set(block.taskId, (keptMinutes.get(block.taskId) ?? 0) + left)
    keptPerDay.set(dayKey(span.start), (keptPerDay.get(dayKey(span.start)) ?? 0) + left)
    if (span.end > (keptEnd.get(block.taskId) ?? now)) keptEnd.set(block.taskId, span.end)
  }

  /** Fills free time in the given order. */
  const fill = (order: Ranked[]) => {
    const slots = free.map((slot) => ({ ...slot }))
    const perDay = new Map(keptPerDay)
    const finish = new Map<string, Date>()
    const placed: Block[] = []
    const noRoom: string[] = []
    const visiting = new Set<string>()

    const place = (item: Ranked): Date | null => {
      const { task, minutes } = item
      const known = finish.get(task.id)
      if (known) return known
      if (noRoom.includes(task.id) || visiting.has(task.id)) return null
      visiting.add(task.id)
      let earliest = from
      for (const id of task.dependsOn ?? []) {
        const first = byId.get(id)
        if (!first) continue
        const done = place(first)
        if (!done) {
          noRoom.push(task.id)
          return null
        }
        if (done > earliest) earliest = done
      }
      let left = minutes - (keptMinutes.get(task.id) ?? 0)
      let end = keptEnd.get(task.id) ?? earliest
      for (let i = 0; i < slots.length && left > 0; i++) {
        const slot = slots[i]
        const start = slot.start < earliest ? earliest : slot.start
        const day = dayKey(start)
        const room = Math.min(minutesIn({ start, end: slot.end }), hours.maxHours * 60 - (perDay.get(day) ?? 0))
        if (room < Math.min(SMALLEST, left)) continue
        let use = Math.min(left, room, left <= LONGEST + SMALLEST ? left : LONGEST)
        // Never leave a scrap at the end that is too short to be worth a block.
        if (left - use > 0 && left - use < SMALLEST) use = Math.max(SMALLEST, use - SMALLEST)
        const stop = addMinutes(start, use)
        placed.push({ id: generateId(), taskId: task.id, start: start.toISOString(), end: stop.toISOString() })
        perDay.set(day, (perDay.get(day) ?? 0) + use)
        left -= use
        if (stop > end) end = stop
        // A breather after a long stretch.
        const next = addMinutes(stop, use >= 90 ? 15 : 0)
        const rest = [
          ...(slot.start < start ? [{ start: slot.start, end: start }] : []),
          ...(next < slot.end ? [{ start: next, end: slot.end }] : []),
        ]
        slots.splice(i, 1, ...rest)
        i += (slot.start < start ? 1 : 0) - 1
      }
      if (left > 0) {
        noRoom.push(task.id)
        return null
      }
      finish.set(task.id, end)
      return end
    }
    for (const item of order) place(item)

    // How far past their deadlines tasks end up. Ones already late cannot be saved by reordering.
    let lateBy = 0
    const late: Ranked[] = []
    for (const item of order) {
      const deadline = deadlines.get(item.task.id)
      if (!deadline || deadline < now) continue
      const over = differenceInMinutes(finish.get(item.task.id) ?? to, deadline)
      if (over > 0 || !finish.has(item.task.id)) {
        lateBy += Math.max(1, over)
        late.push(item)
      }
    }
    return { placed, noRoom, late, lateBy }
  }

  // NPAO order first. Where that would miss a deadline, the task moves ahead of ones that can wait longer.
  let order = todo
  let best = fill(order)
  const tried = new Set<string>()
  for (let round = 0; best.late.length > 0 && round < 150; round++) {
    const item = best.late.find((r) => !tried.has(r.task.id))
    if (!item) break
    const deadline = deadlines.get(item.task.id)!
    const index = order.indexOf(item)
    const target = order.findIndex((r, i) => i < index && (deadlines.get(r.task.id)?.getTime() ?? Infinity) > deadline.getTime())
    if (target < 0) {
      tried.add(item.task.id)
      continue
    }
    const next = order.filter((r) => r !== item)
    next.splice(target, 0, item)
    const result = fill(next)
    if (result.lateBy < best.lateBy) {
      order = next
      best = result
    } else tried.add(item.task.id)
  }
  return {
    blocks: [...past, ...kept, ...best.placed].sort((a, b) => a.start.localeCompare(b.start)),
    noRoom: best.noRoom,
  }
}

export interface PlanProblems {
  /** Planned blocks that now sit on top of something else. Ones you moved there yourself do not count. */
  clashes: Block[]
  /** The time passed and the task is still open. */
  missed: Task[]
  /** Tasks with no or too little time planned. */
  unplanned: Task[]
}

/** What changed since the plan was made. */
export function planProblems(ranked: Ranked[], tasks: Task[], blocks: Block[], busy: Span[], noRoom: string[], now: Date): PlanProblems {
  const waiting = waitingOn(ranked, tasks)
  const open = new Set(ranked.map((r) => r.task.id))
  const future = blocks.filter((b) => open.has(b.taskId) && new Date(b.end) > now)
  const short = ranked.filter((r) => {
    if (waiting.has(r.task.id) || noRoom.includes(r.task.id)) return false
    const running = future.some((b) => b.taskId === r.task.id && new Date(b.start) <= now)
    return !running && future.filter((b) => b.taskId === r.task.id).reduce((sum, b) => sum + minutesIn(toSpan(b)), 0) < r.minutes
  })
  const hadTime = new Set(blocks.filter((b) => new Date(b.end) <= now).map((b) => b.taskId))
  return {
    clashes: future.filter((b) => !b.pinned && busy.some((event) => overlaps(toSpan(b), event))),
    missed: short.filter((r) => hadTime.has(r.task.id)).map((r) => r.task),
    unplanned: short.filter((r) => !hadTime.has(r.task.id)).map((r) => r.task),
  }
}

export interface GoalStatus {
  done: number
  total: number
  /** Your own work left, in minutes. */
  left: number
  /** Work that has no planned time before the deadline. */
  short: number
  /** When the last planned block ends, if everything has a place. */
  finish: Date | null
  /** Tasks in the goal that are with agents, or waiting for them. */
  withAgents: number
}

export function goalStatus(goal: Goal, ranked: Ranked[], tasks: Task[], blocks: Block[], now: Date): GoalStatus {
  const own = tasks.filter((t) => goal.projectIds.includes(t.projectId))
  const work = ranked.filter((r) => goal.projectIds.includes(r.task.projectId))
  const deadline = endOfDay(parseDate(goal.deadline) ?? now)
  const future = blocks.map((b) => ({ ...b, ...toSpan(b) })).filter((b) => b.end > now)
  let short = 0
  let everythingPlaced = true
  let finish: Date | null = null
  for (const item of work) {
    const planned = future.filter((b) => b.taskId === item.task.id)
    // A block you are in the middle of counts in full.
    const sum = (list: Span[]) => list.reduce((total, b) => total + minutesIn(b), 0)
    short += Math.max(0, item.minutes - sum(planned.filter((b) => b.end <= deadline)))
    if (sum(planned) < item.minutes) everythingPlaced = false
    for (const b of planned) if (!finish || b.end > finish) finish = b.end
  }
  const waiting = waitingOn(ranked, tasks)
  return {
    done: own.filter((t) => t.status === "completed").length,
    total: own.length,
    left: work.reduce((sum, r) => sum + r.minutes, 0),
    short,
    finish: everythingPlaced ? finish : null,
    withAgents: own.filter((t) => t.status !== "completed" && (t.agentId || waiting.has(t.id))).length,
  }
}
