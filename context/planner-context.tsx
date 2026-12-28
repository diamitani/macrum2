"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { addDays } from "date-fns"
import { toast } from "@/components/ui/use-toast"
import { useCloudList } from "@/context/cloud-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { apiFetch } from "@/lib/api-fetch"
import type { FeedEvent } from "@/lib/ics"
import { guessAll, rankTasks, type Guess, type Ranked } from "@/lib/npao"
import {
  DEFAULT_HOURS,
  expandBusy,
  horizon,
  planProblems,
  planTime,
  type Block,
  type BusyEvent,
  type BusyTime,
  type CalendarItem,
  type Feed,
  type Goal,
  type Hours,
  type PlanProblems,
  type Schedule,
} from "@/lib/planner"
import { generateId } from "@/lib/utils"

type NewGoal = Pick<Goal, "title" | "deadline" | "projectIds">
interface PlannerContextType {
  now: Date
  goals: Goal[]
  saveGoal: (goal: NewGoal, id?: string) => void
  deleteGoal: (id: string) => void

  /** Your own open tasks in NPAO order. */
  ranked: Ranked[]
  guesses: Map<string, Guess>

  schedule: Schedule | undefined
  /** Planned blocks whose task is still open. */
  blocks: Block[]
  problems: PlanProblems
  isPlanning: boolean
  planNow: () => Promise<void>
  moveBlock: (id: string, start: Date) => void
  unlockBlock: (id: string) => void

  hours: Hours
  /** False until you have looked at your working hours once. */
  hoursSet: boolean
  busyTimes: BusyTime[]
  feeds: Feed[]
  /** Everything that takes your time between two moments: your calendars and times you blocked. */
  busyBetween: (from: Date, to: Date) => BusyEvent[]
  saveCalendarItem: (item: CalendarItem) => void
  deleteCalendarItem: (id: string) => void
  /** Calendars that could not be read. */
  failedFeeds: Feed[]
  loadFeeds: () => Promise<{ events: BusyEvent[]; failed: Feed[] }>
}

const PlannerContext = createContext<PlannerContextType | undefined>(undefined)

export async function fetchFeed(url: string): Promise<BusyEvent[]> {
  const response = await apiFetch("/api/calendar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  })
  const body = (await response.json().catch(() => null)) as { events?: FeedEvent[]; error?: string } | null
  if (!response.ok || !body?.events) throw new Error(body?.error ?? "That calendar did not open. Try again.")
  return body.events.map((e) => ({ title: e.title, start: new Date(e.start), end: new Date(e.end) }))
}

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const { tasks } = useTasks()
  const { projects } = useProjects()
  const [goals, setGoals] = useCloudList<Goal>("goal")
  const [schedules, setSchedules] = useCloudList<Schedule>("schedule")
  const [items, setItems] = useCloudList<CalendarItem>("calendar")
  const [feedEvents, setFeedEvents] = useState<Record<string, BusyEvent[]>>({})
  const [failedIds, setFailedIds] = useState<string[]>([])
  const [isPlanning, setIsPlanning] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const savedHours = items.find((i): i is Hours => i.type === "hours")
  const hours = savedHours ?? DEFAULT_HOURS
  const busyTimes = useMemo(() => items.filter((i): i is BusyTime => i.type === "busy"), [items])
  const feeds = useMemo(() => items.filter((i): i is Feed => i.type === "feed"), [items])
  const schedule = schedules[0]

  const ranked = useMemo(() => rankTasks(tasks, projects), [tasks, projects])
  const guesses = useMemo(() => guessAll(tasks), [tasks])
  const blocks = useMemo(() => {
    const open = new Set(tasks.filter((t) => t.status !== "completed").map((t) => t.id))
    return (schedule?.blocks ?? []).filter((b) => open.has(b.taskId))
  }, [schedule, tasks])

  const allFeedEvents = useMemo(() => feeds.flatMap((f) => feedEvents[f.id] ?? []), [feeds, feedEvents])
  const busyBetween = useCallback(
    (from: Date, to: Date) => [
      ...allFeedEvents.filter((e) => e.start < to && e.end > from),
      ...expandBusy(busyTimes, from, to),
    ],
    [allFeedEvents, busyTimes],
  )
  const problems = useMemo(
    () => planProblems(ranked, tasks, blocks, busyBetween(now, addDays(now, 190)), schedule?.noRoom ?? [], now),
    [ranked, tasks, blocks, busyBetween, schedule, now],
  )

  // Planning waits for calendars to load, so it reads the newest values when they arrive.
  const latest = useRef({ tasks, projects, goals, hours, busyTimes, feeds })
  latest.current = { tasks, projects, goals, hours, busyTimes, feeds }

  const loadFeeds = useCallback(async () => {
    const list = latest.current.feeds
    const results = await Promise.all(
      list.map(async (feed) => {
        try {
          return { feed, events: await fetchFeed(feed.url) }
        } catch {
          return { feed, events: null }
        }
      }),
    )
    const good = results.filter((r): r is { feed: Feed; events: BusyEvent[] } => r.events !== null)
    setFeedEvents((prev) => ({ ...prev, ...Object.fromEntries(good.map((r) => [r.feed.id, r.events])) }))
    const failed = results.filter((r) => r.events === null).map((r) => r.feed)
    setFailedIds(failed.map((f) => f.id))
    return { events: good.flatMap((r) => r.events), failed }
  }, [])

  const planNow = useCallback(async () => {
    setIsPlanning(true)
    try {
      const { events, failed } = await loadFeeds()
      if (failed.length > 0) {
        toast({
          title: "Not planned",
          description: `${failed.map((f) => f.name).join(" and ")} could not be read, so your free time is not certain. Try again, or remove it in Calendar settings.`,
          variant: "destructive",
        })
        return
      }
      const input = latest.current
      const at = new Date()
      const busy = [...events, ...expandBusy(input.busyTimes, at, horizon(input.goals, at))]
      let noRoom = 0
      setSchedules((prev) => {
        const plan = planTime({ ...input, busy, blocks: prev[0]?.blocks ?? [], now: at })
        noRoom = plan.noRoom.length
        return [{ id: "schedule", ...plan, madeAt: at.toISOString() }]
      })
      setNow(at)
      toast({
        title: "Your time is planned",
        description: noRoom > 0 ? `${noRoom} ${noRoom === 1 ? "task does" : "tasks do"} not fit in your free time.` : undefined,
      })
    } finally {
      setIsPlanning(false)
    }
  }, [loadFeeds, setSchedules])

  const changeBlock = useCallback(
    (id: string, change: (block: Block) => Block) =>
      setSchedules((prev) =>
        prev.map((s) => ({
          ...s,
          blocks: s.blocks.map((b) => (b.id === id ? change(b) : b)).sort((a, b) => a.start.localeCompare(b.start)),
        })),
      ),
    [setSchedules],
  )

  return (
    <PlannerContext.Provider
      value={{
        now,
        goals,
        saveGoal: (goal, id) => {
          const at = new Date().toISOString()
          setGoals((prev) =>
            id
              ? prev.map((g) => (g.id === id ? { ...g, ...goal, updatedAt: at } : g))
              : [...prev, { ...goal, id: generateId(), createdAt: at, updatedAt: at }],
          )
        },
        deleteGoal: (id) => setGoals((prev) => prev.filter((g) => g.id !== id)),
        ranked,
        guesses,
        schedule,
        blocks,
        problems,
        isPlanning,
        planNow,
        moveBlock: (id, start) =>
          changeBlock(id, (b) => {
            const length = new Date(b.end).getTime() - new Date(b.start).getTime()
            return { ...b, start: start.toISOString(), end: new Date(start.getTime() + length).toISOString(), pinned: true }
          }),
        unlockBlock: (id) => changeBlock(id, ({ pinned: _pinned, ...b }) => b),
        hours,
        hoursSet: Boolean(savedHours),
        busyTimes,
        feeds,
        busyBetween,
        saveCalendarItem: (item) =>
          setItems((prev) => (prev.some((i) => i.id === item.id) ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item])),
        deleteCalendarItem: (id) => setItems((prev) => prev.filter((i) => i.id !== id)),
        failedFeeds: feeds.filter((f) => failedIds.includes(f.id)),
        loadFeeds,
      }}
    >
      {children}
    </PlannerContext.Provider>
  )
}

export function usePlanner() {
  const context = useContext(PlannerContext)
  if (!context) throw new Error("usePlanner must be used within a PlannerProvider")
  return context
}

/** Accepts the NPAO agent's guesses, or your corrections to them. */
export function useSortTasks() {
  const { updateTask } = useTasks()
  return (choices: { id: string; npao: Task["npao"]; minutes: number }[]) => {
    for (const { id, npao, minutes } of choices) void updateTask(id, { npao, minutes }, true)
  }
}
