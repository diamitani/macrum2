import { isOverdue } from "@/lib/sides"

/** How a project is going, in your own judgment. Separate from its stage (planning, in progress...). */
export type Health = "on-track" | "at-risk" | "off-track" | "on-hold"

export interface ProjectUpdate {
  id: string
  health: Health
  note: string
  createdAt: string
}

export const HEALTH: Record<Health, { label: string; badge: string; dot: string }> = {
  "on-track": {
    label: "On track",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    dot: "bg-emerald-500",
  },
  "at-risk": {
    label: "At risk",
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-200",
    dot: "bg-amber-500",
  },
  "off-track": {
    label: "Off track",
    badge: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    dot: "bg-red-500",
  },
  "on-hold": {
    label: "On hold",
    badge: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200",
    dot: "bg-slate-400",
  },
}

export const HEALTH_KEYS = Object.keys(HEALTH) as Health[]

interface HasHealth {
  status: string
  dueDate?: string
  updates?: ProjectUpdate[]
}

/** Updates are stored newest first. */
export function currentHealth(project: HasHealth): Health | null {
  const health = project.updates?.[0]?.health
  return health && health in HEALTH ? health : null
}

/** Open projects that are late, at risk or off track. Projects on hold are left alone. */
export function needsAttention(project: HasHealth): boolean {
  if (project.status === "completed") return false
  const health = currentHealth(project)
  if (health === "on-hold") return false
  return health === "at-risk" || health === "off-track" || isOverdue(project)
}
