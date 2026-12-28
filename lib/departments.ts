import type { Agent, Work } from "@/lib/agents"
import type { Task } from "@/context/task-context"

/** Operating desks. Each one gathers that department's records, work, and agents. */
export type DepartmentId = "executive" | "sales" | "marketing" | "product" | "finance" | "operations"

export interface DepartmentLink {
  label: string
  href: string
}

export interface Department {
  id: DepartmentId
  name: string
  desk: string
  summary: string
  href: string
  /** Agent roles that belong on this desk. Executive also sees every agent. */
  roles: string[]
  records: DepartmentLink[]
}

export const DEPARTMENTS: Department[] = [
  {
    id: "executive",
    name: "Executive",
    desk: "HoldCo overview",
    summary: "Companies, pipeline, late work, and every agent waiting on you.",
    href: "/",
    roles: ["Lead", "Account lead"],
    records: [
      { label: "Command Center", href: "/command-center" },
      { label: "Portfolio", href: "/portfolio" },
      { label: "Clients", href: "/clients" },
      { label: "Agent roster", href: "/agents" },
    ],
  },
  {
    id: "sales",
    name: "Sales",
    desk: "Pipeline desk",
    summary: "Deals, people, and the sales agents who draft outreach.",
    href: "/departments/sales",
    roles: ["Sales"],
    records: [
      { label: "CRM", href: "/crm" },
      { label: "Deals", href: "/deals" },
      { label: "People", href: "/contacts" },
      { label: "Clients", href: "/clients" },
    ],
  },
  {
    id: "marketing",
    name: "Marketing",
    desk: "Voice and updates",
    summary: "Copy, client updates, and the notebook the marketing agents write from.",
    href: "/departments/marketing",
    roles: ["Marketing", "Client updates"],
    records: [
      { label: "Notebook", href: "/notebook" },
      { label: "Clients", href: "/clients" },
      { label: "Portfolio", href: "/portfolio" },
    ],
  },
  {
    id: "product",
    name: "Product",
    desk: "Build desk",
    summary: "Projects, specs, and the product agents who turn ideas into work.",
    href: "/departments/product",
    roles: ["Product"],
    records: [
      { label: "All projects", href: "/projects" },
      { label: "Portfolio projects", href: "/portfolio/projects" },
      { label: "Client projects", href: "/clients/projects" },
      { label: "Tasks", href: "/tasks" },
    ],
  },
  {
    id: "finance",
    name: "Finance",
    desk: "Money desk",
    summary: "Pipeline value, won revenue, and expenses waiting on a decision.",
    href: "/departments/finance",
    roles: ["Finance"],
    records: [
      { label: "Deals", href: "/deals" },
      { label: "CRM", href: "/crm" },
      { label: "Command Center", href: "/command-center" },
    ],
  },
  {
    id: "operations",
    name: "Operations",
    desk: "Delivery desk",
    summary: "Tasks, the week, and the agents who keep delivery moving.",
    href: "/departments/operations",
    roles: ["Delivery", "Lead", "Account lead"],
    records: [
      { label: "Tasks", href: "/tasks" },
      { label: "Calendar", href: "/calendar" },
      { label: "All projects", href: "/projects" },
    ],
  },
]

export const DEPARTMENT_IDS = DEPARTMENTS.map((item) => item.id)

export function departmentById(id: string | undefined): Department | undefined {
  return DEPARTMENTS.find((item) => item.id === id)
}

export function parseDepartment(id: string | undefined): DepartmentId | null {
  return DEPARTMENT_IDS.includes(id as DepartmentId) ? (id as DepartmentId) : null
}

export function departmentHref(id: DepartmentId): string {
  return id === "executive" ? "/" : `/departments/${id}`
}

/** Match an agent's role to a desk. Custom roles still show on Executive. */
export function roleMatches(role: string, department: Department): boolean {
  const value = role.trim().toLowerCase()
  return department.roles.some((item) => item.toLowerCase() === value)
}

export function agentsForDepartment(agents: Agent[], department: Department): Agent[] {
  if (department.id === "executive") return agents
  const matched = agents.filter((agent) => roleMatches(agent.role, department))
  return matched
}

export function workForDepartment(work: Work[], agents: Agent[], department: Department): Work[] {
  if (department.id === "executive") return work
  const ids = new Set(agentsForDepartment(agents, department).map((agent) => agent.id))
  return work.filter((item) => ids.has(item.agentId))
}

export function tasksForDepartment(tasks: Task[], agents: Agent[], department: Department): Task[] {
  if (department.id === "executive" || department.id === "operations" || department.id === "product") {
    if (department.id === "executive" || department.id === "operations") return tasks
    const ids = new Set(agentsForDepartment(agents, department).map((agent) => agent.id))
    return tasks.filter((task) => !task.agentId || ids.has(task.agentId))
  }
  const ids = new Set(agentsForDepartment(agents, department).map((agent) => agent.id))
  return tasks.filter((task) => task.agentId && ids.has(task.agentId))
}

export function departmentBrief(department: Department): string {
  return [
    `You are working the ${department.name} desk (${department.desk}).`,
    department.summary,
    `Stay inside this department's work: ${department.records.map((item) => item.label).join(", ")}.`,
    "Use only facts from the workspace. Put [confirm] where a fact is missing.",
  ].join(" ")
}
