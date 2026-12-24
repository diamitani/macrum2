/**
 * Macrum has two sides that work the same way:
 *  - portfolio: companies and products you own
 *  - client:    companies that pay you (or might)
 * Both are stored as a Business. `side` says which section it belongs to.
 */
export type Side = "portfolio" | "client"
export type CompanyStatus = "active" | "inactive" | "planning"

export const SIDES: Record<
  Side,
  {
    label: string
    singular: string
    description: string
    listHref: string
    projectsHref: string
    accent: string
    statuses: Record<CompanyStatus, string>
    groupHint: string
  }
> = {
  portfolio: {
    label: "Portfolio",
    singular: "portfolio company",
    description: "Companies and products you own",
    listHref: "/portfolio",
    projectsHref: "/portfolio/projects",
    accent: "bg-blue-600",
    statuses: { active: "Live", planning: "Building", inactive: "Parked" },
    groupHint: "e.g. Music & Creators",
  },
  client: {
    label: "Clients",
    singular: "client",
    description: "Companies you do work for",
    listHref: "/clients",
    projectsHref: "/clients/projects",
    accent: "bg-emerald-600",
    statuses: { active: "Active", planning: "Prospect", inactive: "Past" },
    groupHint: "e.g. GTM Engineering",
  },
}

export const SIDE_KEYS: Side[] = ["portfolio", "client"]
export const UNGROUPED = "Ungrouped"

/** Records saved before the two sides existed have no `side`; those were all your own businesses. */
export function sideOf(company: { side?: Side }): Side {
  return company.side === "client" ? "client" : "portfolio"
}

export function parseSide(value: string | null | undefined): Side {
  return value === "client" ? "client" : "portfolio"
}

export function newCompanyHref(side: Side): string {
  return `/businesses/new?side=${side}`
}

/** Projects can have no due date. Returns null for missing or unreadable dates. */
export function parseDate(value?: string | null): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function isOverdue(project: { status: string; dueDate?: string }): boolean {
  const due = parseDate(project.dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  // Due today is not late yet.
  return project.status !== "completed" && due !== null && due < today
}

/** Groups A-Z, with Ungrouped last. */
export function groupCompanies<T extends { group?: string; name: string }>(companies: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>()
  for (const company of [...companies].sort((a, b) => a.name.localeCompare(b.name))) {
    const key = company.group?.trim() || UNGROUPED
    groups.set(key, [...(groups.get(key) ?? []), company])
  }
  return [...groups.entries()].sort(([a], [b]) =>
    a === UNGROUPED ? 1 : b === UNGROUPED ? -1 : a.localeCompare(b),
  )
}

/** Progress is worked out from the project's tasks, so it is never out of date. */
export function projectProgress(
  project: { id: string; status: string },
  tasks: { projectId: string; status: string }[],
): { total: number; done: number; percent: number } {
  const own = tasks.filter((t) => t.projectId === project.id)
  const done = own.filter((t) => t.status === "completed").length
  if (own.length === 0) return { total: 0, done: 0, percent: project.status === "completed" ? 100 : 0 }
  return { total: own.length, done, percent: Math.round((done / own.length) * 100) }
}
