import { differenceInCalendarDays } from "date-fns"
import { parseDate } from "@/lib/sides"
import { taskTree } from "@/lib/tasks"
import type { Project } from "@/context/project-context"
import type { Task } from "@/context/task-context"

/**
 * NPAO decides what gets done first: Necessity, Anxiety, Priority, Opportunity, in that order.
 * Everything here is plain rules, so the same tasks always give the same answer and it costs nothing to run.
 */
export type Npao = "necessity" | "anxiety" | "priority" | "opportunity"
export const NPAO: { value: Npao; letter: string; label: string; hint: string; tone: string }[] = [
  {
    value: "necessity",
    letter: "N",
    label: "Necessity",
    hint: "Other work is stuck until this is done",
    tone: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  },
  {
    value: "anxiety",
    letter: "A",
    label: "Anxiety",
    hint: "It nags at you and drags on everything else",
    tone: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  },
  {
    value: "priority",
    letter: "P",
    label: "Priority",
    hint: "The core work that gets you the result",
    tone: "bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-50",
  },
  {
    value: "opportunity",
    letter: "O",
    label: "Opportunity",
    hint: "Growth and nice-to-haves, once the rest is handled",
    tone: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
  },
]
export const NPAO_KEYS = NPAO.map((c) => c.value)
export const npaoInfo = (value: Npao) => NPAO.find((c) => c.value === value) ?? NPAO[2]

export interface Guess {
  category: Npao
  minutes: number
  why: string
}

const NECESSITY =
  /\b(access|log ?in|password|credentials?|api keys?|permissions?|broken|down|outage|crash(es|ing)?|blocked|blocker|unblock|urgent|contract|deposit|invoice|payroll|legal|renew)\b/i
const ANXIETY =
  /\b(decide|choose|pick|figure out|clarify|sort out|clean ?up|organi[sz]e|tidy|reply|respond|answer|chase|worry|overdue|catch up|back to)\b/i
const OPPORTUNITY = /\b(explore|ideas?|maybe|someday|experiment|brainstorm|nice to have|try out|partnership|expand)\b/i

/** First match wins, so quick things come before big ones. */
const TIMES: [RegExp, number][] = [
  [/\b(pay|book|cancel|renew|confirm|remind|forward|share|upload|send)\b/i, 15],
  [/\b(call|email|reply|respond|answer|message|check|follow[- ]?up|chase)\b/i, 30],
  [/\b(meet|meeting|review|test|decide|choose|pick|invoice|update|fix|clean ?up)\b/i, 60],
  [/\b(plan|write|draft|prepare|research|outline|record|edit|proposal|report|copy)\b/i, 90],
  [/\b(design|set ?up|deck|presentation|page|integrate|connect|automate|migrate)\b/i, 180],
  [/\b(build|develop|launch|create|implement|redesign)\b/i, 240],
]
const firstWord = (title: string) => title.trim().toLowerCase().split(/\s+/)[0] ?? ""
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/** What the NPAO agent thinks about each task, with the reason in words. */
export function guessAll(tasks: Task[]): Map<string, Guess> {
  const open = tasks.filter((t) => t.status !== "completed")
  const blocks = blockedCounts(open)
  const timed = tasks.filter((t) => t.minutes)
  return new Map(
    open.map((task) => {
      const count = blocks.get(task.id) ?? 0
      const due = parseDate(task.dueDate)
      const late = due !== null && differenceInCalendarDays(due, new Date()) < 0
      const [category, why]: [Npao, string] =
        count > 0
          ? ["necessity", `${count} other ${count === 1 ? "task waits" : "tasks wait"} for it`]
          : NECESSITY.test(task.title)
            ? ["necessity", `"${task.title.match(NECESSITY)![0]}" usually holds other work up`]
            : ANXIETY.test(task.title)
              ? ["anxiety", `"${task.title.match(ANXIETY)![0]}" is a loose end`]
              : late
                ? ["anxiety", "It is late, so it is on your mind"]
                : OPPORTUNITY.test(task.title)
                  ? ["opportunity", `"${task.title.match(OPPORTUNITY)![0]}" can wait for the core work`]
                  : task.priority === "low"
                    ? ["opportunity", "You marked it low priority"]
                    : ["priority", "Core work for the project"]

      const same = timed.filter((t) => t.id !== task.id && t.title.trim().toLowerCase() === task.title.trim().toLowerCase())
      const alike = timed.filter((t) => t.id !== task.id && firstWord(t.title) === firstWord(task.title))
      const minutes = same.length
        ? median(same.map((t) => t.minutes!))
        : alike.length >= 2
          ? median(alike.map((t) => t.minutes!))
          : (TIMES.find(([words]) => words.test(task.title))?.[1] ?? 60)
      return [task.id, { category, minutes, why }]
    }),
  )
}

/** How many open tasks wait for each task. */
export function blockedCounts(open: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const task of open) for (const id of new Set(task.dependsOn ?? [])) counts.set(id, (counts.get(id) ?? 0) + 1)
  return counts
}

/** True when `taskId` waiting for `otherId` would make both wait for each other forever. */
export function wouldLoop(tasks: Task[], taskId: string, otherId: string): boolean {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const queue = [otherId]
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (id === taskId) return true
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...(byId.get(id)?.dependsOn ?? []))
  }
  return false
}

const STAGE_URGENCY: Record<Project["status"], number> = { planning: 4, "in-progress": 6, "in-review": 8, completed: 2 }

/** 0 to 10. Stage 40%, how much it unblocks 25%, how much it matters 25%, quick wins 10%. */
export function npaoScore(task: Task, project: Project | undefined, blocked: number, minutes: number): number {
  const due = parseDate(task.dueDate)
  const late = due !== null && differenceInCalendarDays(due, new Date()) < 0
  const urgency = late ? 10 : Math.min(10, STAGE_URGENCY[project?.status ?? "planning"] + (blocked > 0 ? 2 : 0))
  const unblocks = blocked === 0 ? 0 : blocked < 3 ? 3 : blocked < 6 ? 6 : 10
  const matters = { high: 9, medium: 5, low: 2 }[task.priority]
  const quick = minutes < 60 ? 10 : minutes <= 240 ? 7 : minutes <= 480 ? 4 : 2
  return Math.round((urgency * 0.4 + unblocks * 0.25 + matters * 0.25 + quick * 0.1) * 10) / 10
}

export interface Ranked {
  task: Task
  category: Npao
  minutes: number
  score: number
  /** The category or the time is a guess you have not confirmed. */
  guessed: boolean
}

/**
 * Your own open tasks in NPAO order. A task with open sub-tasks is left out, because its sub-tasks are the work.
 * Tasks that belong to agents are left out too: they do not use your time.
 */
export function rankTasks(tasks: Task[], projects: Project[]): Ranked[] {
  const open = tasks.filter((t) => t.status !== "completed")
  const guesses = guessAll(tasks)
  const blocked = blockedCounts(open)
  const tree = taskTree(open)
  const project = new Map(projects.map((p) => [p.id, p]))
  return open
    .filter((t) => !t.agentId && tree.childrenOf(t.id).length === 0 && project.get(t.projectId)?.status !== "completed")
    .map((task) => {
      const guess = guesses.get(task.id)!
      const minutes = task.minutes ?? guess.minutes
      const unblocks = blocked.get(task.id) ?? 0
      return {
        task,
        category: task.npao ?? guess.category,
        minutes,
        score: npaoScore(task, project.get(task.projectId), unblocks, minutes),
        guessed: !task.npao || !task.minutes,
      }
    })
    .sort(
      (a, b) =>
        NPAO_KEYS.indexOf(a.category) - NPAO_KEYS.indexOf(b.category) ||
        b.score - a.score ||
        (blocked.get(b.task.id) ?? 0) - (blocked.get(a.task.id) ?? 0) ||
        a.task.createdAt.localeCompare(b.task.createdAt),
    )
}

export const TIME_CHOICES = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 960]

/** 90 becomes "1h 30m". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  return [hours && `${hours}h`, (total % 60 || !hours) && `${total % 60}m`].filter(Boolean).join(" ")
}
