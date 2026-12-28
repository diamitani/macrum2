/** Device preferences for which modules and dashboard blocks are visible. */

export const WORKSPACE_PREFS_KEY = "macrum_workspace_prefs"

export const NAV_MODULES = [
  { id: "dashboard", label: "Executive", href: "/" },
  { id: "sales", label: "Sales", href: "/departments/sales" },
  { id: "marketing", label: "Marketing", href: "/departments/marketing" },
  { id: "product", label: "Product", href: "/departments/product" },
  { id: "finance", label: "Finance", href: "/departments/finance" },
  { id: "operations", label: "Operations", href: "/departments/operations" },
  { id: "command-center", label: "Command Center", href: "/command-center" },
  { id: "crm", label: "CRM", href: "/crm" },
  { id: "tasks", label: "Tasks", href: "/tasks" },
  { id: "calendar", label: "Calendar", href: "/calendar" },
  { id: "agents", label: "Agent team", href: "/agents" },
  { id: "portfolio", label: "Portfolio", href: "/portfolio" },
  { id: "portfolio-projects", label: "Portfolio projects", href: "/portfolio/projects" },
  { id: "clients", label: "Clients", href: "/clients" },
  { id: "client-projects", label: "Client projects", href: "/clients/projects" },
  { id: "deals", label: "Deals", href: "/deals" },
  { id: "projects", label: "All projects", href: "/projects" },
  { id: "contacts", label: "People", href: "/contacts" },
  { id: "notebook", label: "Notebook", href: "/notebook" },
  { id: "twenty", label: "Twenty", href: "/twenty" },
  { id: "settings", label: "Settings", href: "/settings" },
] as const

export type NavModuleId = (typeof NAV_MODULES)[number]["id"]

export const DASHBOARD_WIDGETS = [
  { id: "approvals", label: "Approvals waiting" },
  { id: "portfolio", label: "Portfolio overview" },
  { id: "clients", label: "Clients overview" },
  { id: "todos", label: "To do today" },
  { id: "attention", label: "Projects that need attention" },
  { id: "briefing", label: "Daily briefing" },
] as const

export const COMMAND_WIDGETS = [
  { id: "kpis", label: "KPI cards" },
  { id: "pipeline", label: "Pipeline summary" },
  { id: "workspaces", label: "Workspaces" },
  { id: "activity", label: "Recent activity" },
] as const

export type DashboardWidgetId = (typeof DASHBOARD_WIDGETS)[number]["id"]
export type CommandWidgetId = (typeof COMMAND_WIDGETS)[number]["id"]

export interface WorkspacePrefs {
  hiddenModules: NavModuleId[]
  dashboardOrder: DashboardWidgetId[]
  hiddenDashboard: DashboardWidgetId[]
  commandOrder: CommandWidgetId[]
  hiddenCommand: CommandWidgetId[]
}

export const DEFAULT_PREFS: WorkspacePrefs = {
  hiddenModules: [],
  dashboardOrder: DASHBOARD_WIDGETS.map((item) => item.id),
  hiddenDashboard: [],
  commandOrder: COMMAND_WIDGETS.map((item) => item.id),
  hiddenCommand: [],
}

function asIds<T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] {
  if (!Array.isArray(value)) return fallback
  const set = new Set(allowed)
  const next = value.filter((item): item is T => typeof item === "string" && set.has(item as T))
  return [...next, ...fallback.filter((id) => !next.includes(id))]
}

export function normalizePrefs(raw: unknown): WorkspacePrefs {
  const data = raw && typeof raw === "object" ? (raw as Partial<WorkspacePrefs>) : {}
  const navIds = NAV_MODULES.map((item) => item.id)
  const dashIds = DASHBOARD_WIDGETS.map((item) => item.id)
  const commandIds = COMMAND_WIDGETS.map((item) => item.id)
  return {
    hiddenModules: Array.isArray(data.hiddenModules)
      ? data.hiddenModules.filter((id): id is NavModuleId => navIds.includes(id as NavModuleId) && id !== "settings")
      : [],
    dashboardOrder: asIds(data.dashboardOrder, dashIds, DEFAULT_PREFS.dashboardOrder),
    hiddenDashboard: Array.isArray(data.hiddenDashboard)
      ? data.hiddenDashboard.filter((id): id is DashboardWidgetId => dashIds.includes(id as DashboardWidgetId))
      : [],
    commandOrder: asIds(data.commandOrder, commandIds, DEFAULT_PREFS.commandOrder),
    hiddenCommand: Array.isArray(data.hiddenCommand)
      ? data.hiddenCommand.filter((id): id is CommandWidgetId => commandIds.includes(id as CommandWidgetId))
      : [],
  }
}

export function readPrefs(): WorkspacePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS
  try {
    const raw = localStorage.getItem(WORKSPACE_PREFS_KEY)
    return raw ? normalizePrefs(JSON.parse(raw)) : DEFAULT_PREFS
  } catch {
    return DEFAULT_PREFS
  }
}

export function writePrefs(prefs: WorkspacePrefs) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(WORKSPACE_PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Private mode: keep the in-memory choice for this visit.
  }
}

export function moduleForPath(pathname: string): NavModuleId | null {
  if (pathname === "/") return "dashboard"
  const match = NAV_MODULES.filter((item) => item.href !== "/")
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
  return match?.id ?? null
}

export function moveId<T>(list: T[], id: T, direction: -1 | 1): T[] {
  const index = list.indexOf(id)
  const next = index + direction
  if (index < 0 || next < 0 || next >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy
}
