import { addDays, addMonths, setHours, startOfDay } from "date-fns"
import type { Repeat } from "@/lib/tasks"

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]

export interface QuickTask {
  title: string
  dueDate?: string
  priority: "low" | "medium" | "high"
  repeat?: Repeat
  projectId?: string
}

const simplify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "")

/** Best match for "#name": exact, then starts with, then contains. */
function findProject(query: string, projects: { id: string; name: string }[]) {
  const wanted = simplify(query)
  if (!wanted) return undefined
  return (
    projects.find((p) => simplify(p.name) === wanted) ??
    projects.find((p) => simplify(p.name).startsWith(wanted)) ??
    projects.find((p) => simplify(p.name).includes(wanted))
  )
}

/**
 * Reads a task typed as one line, e.g. "Send invoice friday !high #website every month".
 * Anything it does not recognise stays in the title.
 */
export function parseQuickAdd(
  text: string,
  projects: { id: string; name: string }[],
  now = new Date(),
): QuickTask {
  let rest = ` ${text} `
  let due: Date | undefined
  let repeat: Repeat | undefined
  let priority: QuickTask["priority"] = "medium"
  let projectId: string | undefined
  const today = startOfDay(now)

  /** Removes the first match and hands it to `use`. Returning false leaves the text alone. */
  const take = (pattern: RegExp, use: (match: RegExpMatchArray) => boolean | void) => {
    const match = rest.match(pattern)
    if (match && use(match) !== false) rest = rest.replace(match[0], " ")
  }
  const nextWeekday = (name: string) => {
    const ahead = (WEEKDAYS.indexOf(name.toLowerCase()) - today.getDay() + 7) % 7
    return addDays(today, ahead === 0 ? 7 : ahead)
  }

  take(/\s!(high|medium|low)(?=\s)/i, (m) => {
    priority = m[1].toLowerCase() as QuickTask["priority"]
  })
  take(/\s#(\S+)(?=\s)/, (m) => {
    const project = findProject(m[1], projects)
    if (!project) return false
    projectId = project.id
  })
  take(new RegExp(`\\severy\\s+(day|week|month|${WEEKDAYS.join("|")})(?=\\s)`, "i"), (m) => {
    const unit = m[1].toLowerCase()
    repeat = unit === "day" ? "daily" : unit === "month" ? "monthly" : "weekly"
    if (WEEKDAYS.includes(unit)) due = nextWeekday(unit)
  })
  if (!due) {
    take(/\s(?:(?:on|by|due)\s+)?(\d{4})-(\d{2})-(\d{2})(?=\s)/i, (m) => {
      const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
      if (date.getMonth() !== Number(m[2]) - 1 || date.getDate() !== Number(m[3])) return false
      due = date
    })
  }
  if (!due) {
    take(/\sin\s+(\d{1,3})\s+(day|week|month)s?(?=\s)/i, (m) => {
      const amount = Number(m[1])
      const unit = m[2].toLowerCase()
      due = unit === "month" ? addMonths(today, amount) : addDays(today, unit === "week" ? amount * 7 : amount)
    })
  }
  if (!due) {
    take(
      new RegExp(`\\s(?:(?:on|by|due)\\s+)?(today|tomorrow|${WEEKDAYS.join("|")})(?=\\s)`, "i"),
      (m) => {
        const word = m[1].toLowerCase()
        due = word === "today" ? today : word === "tomorrow" ? addDays(today, 1) : nextWeekday(word)
      },
    )
  }

  return {
    title: rest.replace(/\s+/g, " ").trim(),
    // Noon, so the saved day does not shift between time zones.
    dueDate: due ? setHours(due, 12).toISOString() : undefined,
    priority,
    repeat,
    projectId,
  }
}
