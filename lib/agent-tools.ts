import { MAX_OUTPUT, agentBrief, type Agent, type Work } from "@/lib/agents"
import { AgentError, type AgentStore } from "@/lib/agent-store"
import { HEALTH, HEALTH_KEYS, currentHealth, needsAttention, type Health } from "@/lib/health"
import { isOverdue, projectProgress, sideOf } from "@/lib/sides"
import { NPAO, NPAO_KEYS, formatMinutes, guessAll, rankTasks, wouldLoop } from "@/lib/npao"
import { goalStatus, waitingOn, type Goal } from "@/lib/planner"
import { applyTaskChange, byDueThenPriority, copySubtasks, dueBucket } from "@/lib/tasks"
import { generateId } from "@/lib/utils"
import type { Business } from "@/context/business-context"
import type { Project } from "@/context/project-context"
import type { Task } from "@/context/task-context"

/** Every tool Claude can use on a Macrum account. There is no delete tool, and the database refuses one. */
type Args = Record<string, unknown>
interface Tool {
  description: string
  properties: Record<string, object>
  required?: string[]
  readOnly?: boolean
  run: (store: AgentStore, args: Args) => Promise<unknown>
}

const text = (description: string) => ({ type: "string", description })
const oneOf = (values: readonly string[], description: string) => ({ type: "string", enum: values, description })
const COMPANY = text("Company name or id")
const PROJECT = text("Project name or id")
const AGENT = text("Agent name or id")
const DUE = text("Due date as YYYY-MM-DD")
const PRIORITIES = ["low", "medium", "high"] as const
const TASK_STATUSES = ["todo", "in-progress", "in-review", "completed"] as const

const CATEGORY = oneOf(NPAO_KEYS, `NPAO category. ${NPAO.map((c) => `${c.value}: ${c.hint}`).join(". ")}.`)
const MINUTES = { type: "integer", minimum: 5, maximum: 6000, description: "Time still needed, in minutes" }
const AFTER = text("Title or id of a task that has to be done first")

function minutes(args: Args): number | undefined {
  const value = args.minutes
  if (value === undefined || value === null) return undefined
  if (!Number.isInteger(value) || (value as number) < 5 || (value as number) > 6000) {
    throw new AgentError("minutes must be a whole number from 5 to 6000.")
  }
  return value as number
}

function str(args: Args, name: string, max = 2000): string | undefined {
  const value = args[name]
  if (value === undefined || value === null || value === "") return undefined
  if (typeof value !== "string") throw new AgentError(`${name} must be text.`)
  if (value.length > max) throw new AgentError(`${name} is too long. The limit is ${max} characters.`)
  return value.trim()
}
function need(args: Args, name: string, max?: number): string {
  const value = str(args, name, max)
  if (!value) throw new AgentError(`${name} is required.`)
  return value
}
function pick<T extends string>(args: Args, name: string, values: readonly T[]): T | undefined {
  const value = str(args, name)
  if (value === undefined) return undefined
  if (!values.includes(value as T)) throw new AgentError(`${name} must be one of: ${values.join(", ")}.`)
  return value as T
}
function dueDate(args: Args): string | undefined {
  const value = str(args, "due")
  if (!value) return undefined
  // Noon UTC, so it stays the same calendar day across the Americas, Europe and Africa.
  const date = new Date(`${value}T12:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) {
    throw new AgentError("due must be a real date written as YYYY-MM-DD.")
  }
  return date.toISOString()
}

/** Finds by id, then exact name, then part of the name. Asks instead of guessing when several fit. */
function find<T extends { id: string }>(what: string, list: T[], ref: string, name: (item: T) => string): T {
  const wanted = ref.toLowerCase()
  const exact = list.filter((item) => item.id === ref)
  const named = exact.length ? exact : list.filter((item) => name(item).toLowerCase() === wanted)
  const matches = named.length ? named : list.filter((item) => name(item).toLowerCase().includes(wanted))
  if (matches.length === 1) return matches[0]
  const options = (matches.length ? matches : list).slice(0, 15).map((item) => `${name(item)} (id ${item.id})`)
  throw new AgentError(
    matches.length
      ? `More than one ${what} matches "${ref}". Use the id: ${options.join("; ")}`
      : `No ${what} matches "${ref}".${options.length ? ` Available: ${options.join("; ")}` : ""}`,
  )
}
const findCompany = (list: Business[], ref: string) => find("company", list, ref, (c) => c.name)
const findProject = (list: Project[], ref: string) => find("project", list, ref, (p) => p.name)
const findTask = (list: Task[], ref: string) => find("task", list, ref, (t) => t.title)
const findAgent = (list: Agent[], ref: string) => find("agent", list, ref, (a) => a.name)

const day = (iso?: string) => iso?.slice(0, 10)
const showTask = (task: Task, projects: Project[], agents: Agent[], tasks: Task[]) => ({
  id: task.id,
  title: task.title,
  description: task.description || undefined,
  status: task.status,
  priority: task.priority,
  due: day(task.dueDate),
  overdue: dueBucket(task) === "overdue" || undefined,
  category: task.npao,
  minutes: task.minutes,
  waits_for: task.dependsOn?.length
    ? tasks.filter((t) => task.dependsOn!.includes(t.id) && t.status !== "completed").map((t) => t.title)
    : undefined,
  project: projects.find((p) => p.id === task.projectId)?.name,
  agent: agents.find((a) => a.id === task.agentId)?.name,
  part_of: tasks.find((t) => t.id === task.parentId)?.title,
  subtasks:
    tasks.some((t) => t.parentId === task.id)
      ? tasks.filter((t) => t.parentId === task.id).map((t) => ({ id: t.id, title: t.title, status: t.status }))
      : undefined,
})
const showProject = (project: Project, companies: Business[], tasks: Task[]) => {
  const progress = projectProgress(project, tasks)
  const health = currentHealth(project)
  return {
    id: project.id,
    name: project.name,
    company: companies.find((c) => c.id === project.businessId)?.name,
    description: project.description || undefined,
    status: project.status,
    health: health ? HEALTH[health].label : undefined,
    latest_update: project.updates?.[0]?.note || undefined,
    due: day(project.dueDate),
    overdue: isOverdue(project) || undefined,
    tasks_done: `${progress.done} of ${progress.total}`,
  }
}

/** An agent only works for its own company. */
function checkCompany(agent: Agent, project: Project) {
  if (agent.businessId !== project.businessId) {
    throw new AgentError(`${agent.name} works for a different company than the project "${project.name}".`)
  }
}

async function saveTaskChange(store: AgentStore, id: string, updates: Partial<Task>): Promise<Task> {
  let next: Task | null = null
  const saved = await store.change("task", id, (current) => {
    const result = applyTaskChange(current, updates)
    next = result.next
    return result.updated
  })
  if (next) {
    await store.add("task", next)
    for (const copy of copySubtasks(await store.list("task"), saved, next)) await store.add("task", copy)
  }
  return saved
}

export const TOOLS: Record<string, Tool> = {
  list_companies: {
    description: "List companies. The portfolio side is what the owner owns; the client side is who they work for.",
    properties: { side: oneOf(["portfolio", "client"], "Only this side") },
    readOnly: true,
    run: async (store, args) => {
      const side = pick(args, "side", ["portfolio", "client"] as const)
      const [companies, projects] = await Promise.all([store.list("business"), store.list("project")])
      return companies
        .filter((c) => !side || sideOf(c) === side)
        .map((c) => ({
          id: c.id,
          name: c.name,
          side: sideOf(c),
          status: c.status,
          group: c.group || undefined,
          description: c.description || undefined,
          open_projects: projects.filter((p) => p.businessId === c.id && p.status !== "completed").length,
        }))
    },
  },
  list_projects: {
    description: "List projects with status, health, latest update and progress.",
    properties: { company: COMPANY, include_completed: { type: "boolean", description: "Default false" } },
    readOnly: true,
    run: async (store, args) => {
      const [companies, projects, tasks] = await Promise.all([
        store.list("business"),
        store.list("project"),
        store.list("task"),
      ])
      const ref = str(args, "company")
      const company = ref && findCompany(companies, ref)
      return projects
        .filter((p) => (!company || p.businessId === company.id) && (args.include_completed || p.status !== "completed"))
        .map((p) => showProject(p, companies, tasks))
    },
  },
  list_tasks: {
    description: "List open tasks, soonest due first. Filter by company, project, agent or status.",
    properties: {
      company: COMPANY,
      project: PROJECT,
      agent: AGENT,
      status: oneOf(TASK_STATUSES, "Only this status. Without it, completed tasks are left out."),
    },
    readOnly: true,
    run: async (store, args) => {
      const [companies, projects, tasks, agents] = await Promise.all([
        store.list("business"),
        store.list("project"),
        store.list("task"),
        store.list("agent"),
      ])
      const status = pick(args, "status", TASK_STATUSES)
      const companyRef = str(args, "company")
      const projectRef = str(args, "project")
      const agentRef = str(args, "agent")
      const company = companyRef && findCompany(companies, companyRef)
      const project = projectRef && findProject(projects, projectRef)
      const agent = agentRef && findAgent(agents, agentRef)
      const inCompany = company && new Set(projects.filter((p) => p.businessId === company.id).map((p) => p.id))
      const found = tasks
        .filter((t) => (status ? t.status === status : t.status !== "completed"))
        .filter((t) => !inCompany || inCompany.has(t.projectId))
        .filter((t) => !project || t.projectId === project.id)
        .filter((t) => !agent || t.agentId === agent.id)
        .sort(byDueThenPriority)
      return { total: found.length, tasks: found.slice(0, 100).map((t) => showTask(t, projects, agents, tasks)) }
    },
  },
  list_agents: {
    description: "List the agent team: who works for which company, how much they may do alone, and how many open tasks they have.",
    properties: { company: COMPANY },
    readOnly: true,
    run: async (store, args) => {
      const [companies, agents, tasks] = await Promise.all([
        store.list("business"),
        store.list("agent"),
        store.list("task"),
      ])
      const ref = str(args, "company")
      const company = ref && findCompany(companies, ref)
      return agents
        .filter((a) => !company || a.businessId === company.id)
        .map((a) => ({
          id: a.id,
          name: a.name,
          role: a.role,
          company: companies.find((c) => c.id === a.businessId)?.name,
          status: a.status,
          finishes_tasks_alone: a.autonomy === "auto",
          open_tasks: tasks.filter((t) => t.agentId === a.id && t.status !== "completed").length,
        }))
    },
  },
  get_agent_work: {
    description:
      "Start here to work as one of the agents. Returns the agent's brief, its open tasks in order, and anything the owner sent back. Do each task, then call submit_work.",
    properties: { agent: AGENT },
    required: ["agent"],
    readOnly: true,
    run: async (store, args) => {
      const [companies, projects, tasks, agents, work] = await Promise.all([
        store.list("business"),
        store.list("project"),
        store.list("task"),
        store.list("agent"),
        store.list("work"),
      ])
      const agent = findAgent(agents, need(args, "agent"))
      if (agent.status === "paused") throw new AgentError(`${agent.name} is paused. The owner can turn it back on.`)
      const own = work.filter((w) => w.agentId === agent.id)
      const waiting = new Set(own.filter((w) => w.status === "waiting").map((w) => w.taskId))
      const todo = tasks
        .filter((t) => t.agentId === agent.id && t.status !== "completed" && !waiting.has(t.id))
        .sort(byDueThenPriority)
      return {
        brief: agentBrief(agent, companies.find((c) => c.id === agent.businessId)),
        when_done:
          agent.autonomy === "auto"
            ? "submit_work finishes the task."
            : "submit_work puts it in front of the owner, who approves it or sends it back.",
        tasks: todo.slice(0, 25).map((t) => {
          const last = own.filter((w) => w.taskId === t.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
          return {
            ...showTask(t, projects, agents, tasks),
            sent_back:
              last?.status === "returned" ? { feedback: last.feedback, previous_output: last.output } : undefined,
          }
        }),
        projects: projects
          .filter((p) => p.businessId === agent.businessId && p.status !== "completed")
          .map((p) => showProject(p, companies, tasks)),
        waiting_for_approval: waiting.size,
      }
    },
  },
  submit_work: {
    description:
      "Hand in the finished work for a task that belongs to an agent. Include the whole result in output, not a description of it.",
    properties: {
      agent: AGENT,
      task: text("Task title or id. It must be assigned to this agent."),
      summary: text("One or two sentences: what you did and anything the owner should check"),
      output: text("The finished work as plain text or Markdown"),
    },
    required: ["agent", "task", "summary", "output"],
    run: async (store, args) => {
      const [projects, tasks, agents, work] = await Promise.all([
        store.list("project"),
        store.list("task"),
        store.list("agent"),
        store.list("work"),
      ])
      const agent = findAgent(agents, need(args, "agent"))
      if (agent.status === "paused") throw new AgentError(`${agent.name} is paused. The owner can turn it back on.`)
      const task = findTask(tasks.filter((t) => t.agentId === agent.id), need(args, "task"))
      if (task.status === "completed") throw new AgentError("That task is already done.")
      if (work.some((w) => w.taskId === task.id && w.status === "waiting")) {
        throw new AgentError("Work for that task is already waiting for the owner.")
      }
      const auto = agent.autonomy === "auto"
      const item: Work = {
        id: generateId(),
        agentId: agent.id,
        businessId: projects.find((p) => p.id === task.projectId)?.businessId ?? agent.businessId,
        projectId: task.projectId,
        taskId: task.id,
        title: task.title,
        summary: need(args, "summary", 1000),
        output: need(args, "output", MAX_OUTPUT),
        status: auto ? "auto" : "waiting",
        createdAt: new Date().toISOString(),
      }
      await store.add("work", item)
      await saveTaskChange(store, task.id, { status: auto ? "completed" : "in-review" })
      await store.log("submit_work", `${agent.name}: ${task.title}`)
      return auto ? "Saved. The task is done." : "Saved. It is waiting for the owner's approval."
    },
  },
  add_company: {
    description: "Add a company. Check list_companies first so you do not add it twice.",
    properties: {
      name: text("Company name"),
      side: oneOf(["portfolio", "client"], "portfolio if the owner owns it, client if they work for it"),
      description: text("What the company does"),
      group: text("Optional heading to list it under"),
    },
    required: ["name", "side"],
    run: async (store, args) => {
      const name = need(args, "name", 120)
      const side = pick(args, "side", ["portfolio", "client"] as const)
      if (!side) throw new AgentError("side is required.")
      const companies = await store.list("business")
      if (companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        throw new AgentError(`${name} already exists.`)
      }
      const now = new Date().toISOString()
      const company: Business = {
        id: generateId(),
        name,
        side,
        group: str(args, "group", 80),
        description: str(args, "description") ?? "",
        industry: "",
        status: "active",
        createdAt: now,
        updatedAt: now,
        projectCount: 0,
        activeProjects: 0,
      }
      await store.add("business", company)
      await store.log("add_company", name)
      return { id: company.id, name }
    },
  },
  add_project: {
    description: "Add a project to a company.",
    properties: {
      company: COMPANY,
      name: text("Project name"),
      description: text("What it is and what done looks like"),
      priority: oneOf(PRIORITIES, "Default medium"),
      due: DUE,
    },
    required: ["company", "name"],
    run: async (store, args) => {
      const [companies, projects] = await Promise.all([store.list("business"), store.list("project")])
      const company = findCompany(companies, need(args, "company"))
      const name = need(args, "name", 160)
      if (projects.some((p) => p.businessId === company.id && p.name.toLowerCase() === name.toLowerCase())) {
        throw new AgentError(`${company.name} already has a project called ${name}.`)
      }
      const now = new Date().toISOString()
      const project: Project = {
        id: generateId(),
        name,
        description: str(args, "description", 5000) ?? "",
        businessId: company.id,
        status: "planning",
        priority: pick(args, "priority", PRIORITIES) ?? "medium",
        progress: 0,
        startDate: now,
        dueDate: dueDate(args) ?? "",
        createdAt: now,
        updatedAt: now,
        taskCount: 0,
        completedTasks: 0,
      }
      await store.add("project", project)
      await store.log("add_project", `${name} for ${company.name}`)
      return { id: project.id, name, company: company.name }
    },
  },
  add_task: {
    description:
      "Add a task to a project, or a sub-task to a task by sending parent. Give it to an agent, or leave agent out to put it on the owner's own list.",
    properties: {
      project: text("Project name or id. Not needed when parent is sent."),
      parent: text("Title or id of the task this is a part of"),
      title: text("Short, starts with a verb"),
      description: text("Everything needed to do it"),
      priority: oneOf(PRIORITIES, "Default medium"),
      due: DUE,
      agent: AGENT,
      category: CATEGORY,
      minutes: MINUTES,
      after: AFTER,
    },
    required: ["title"],
    run: async (store, args) => {
      const [projects, tasks, agents] = await Promise.all([
        store.list("project"),
        store.list("task"),
        store.list("agent"),
      ])
      const projectRef = str(args, "project")
      const named = projectRef ? findProject(projects, projectRef) : undefined
      const parentRef = str(args, "parent")
      const parent = parentRef
        ? findTask(named ? tasks.filter((t) => t.projectId === named.id) : tasks, parentRef)
        : undefined
      const project = named ?? projects.find((p) => p.id === parent?.projectId)
      if (!project) throw new AgentError("Send project, or parent to add a sub-task.")
      const agentRef = str(args, "agent")
      const agent = agentRef ? findAgent(agents, agentRef) : undefined
      if (agent) checkCompany(agent, project)
      const afterRef = str(args, "after")
      const now = new Date().toISOString()
      const task: Task = {
        id: generateId(),
        title: need(args, "title", 200),
        description: str(args, "description", 5000),
        status: "todo",
        priority: pick(args, "priority", PRIORITIES) ?? "medium",
        dueDate: dueDate(args),
        projectId: project.id,
        parentId: parent?.id,
        agentId: agent?.id,
        dependsOn: afterRef ? [findTask(tasks, afterRef).id] : [],
        npao: pick(args, "category", NPAO_KEYS),
        minutes: minutes(args),
        createdAt: now,
        updatedAt: now,
      }
      await store.add("task", task)
      await store.log("add_task", `${task.title} (${project.name})`)
      return showTask(task, projects, agents, [...tasks, task])
    },
  },
  update_task: {
    description:
      "Change a task. Only fields you send are changed. To finish an agent's task use submit_work. An agent can be set only if the task has none.",
    properties: {
      task: text("Task title or id"),
      title: text("New title"),
      description: text("New description"),
      status: oneOf(TASK_STATUSES, "New status"),
      priority: oneOf(PRIORITIES, "New priority"),
      due: DUE,
      agent: AGENT,
      category: CATEGORY,
      minutes: MINUTES,
      after: AFTER,
    },
    required: ["task"],
    run: async (store, args) => {
      const [projects, tasks, agents] = await Promise.all([
        store.list("project"),
        store.list("task"),
        store.list("agent"),
      ])
      const task = findTask(tasks, need(args, "task"))
      const agentRef = str(args, "agent")
      const agent = agentRef ? findAgent(agents, agentRef) : undefined
      const project = projects.find((p) => p.id === task.projectId)
      if (agent && project) checkCompany(agent, project)
      const afterRef = str(args, "after")
      const after = afterRef ? findTask(tasks, afterRef) : undefined
      if (after && wouldLoop(tasks, task.id, after.id)) {
        throw new AgentError(`"${after.title}" already waits for "${task.title}".`)
      }
      const updates: Partial<Task> = Object.fromEntries(
        Object.entries({
          title: str(args, "title", 200),
          description: str(args, "description", 5000),
          status: pick(args, "status", TASK_STATUSES),
          priority: pick(args, "priority", PRIORITIES),
          dueDate: dueDate(args),
          agentId: agent?.id,
          npao: pick(args, "category", NPAO_KEYS),
          minutes: minutes(args),
          dependsOn: after ? [...new Set([...(task.dependsOn ?? []), after.id])] : undefined,
        }).filter(([, value]) => value !== undefined),
      )
      if (Object.keys(updates).length === 0) throw new AgentError("Nothing to change.")
      const saved = await saveTaskChange(store, task.id, updates)
      await store.log("update_task", `${saved.title}: ${Object.keys(updates).join(", ").replace("Id", "")}`)
      return showTask(saved, projects, agents, tasks)
    },
  },
  post_project_update: {
    description: "Post a status update on a project. It shows on the dashboard.",
    properties: {
      project: PROJECT,
      health: oneOf(HEALTH_KEYS, "How the project is going"),
      note: text("What changed and what happens next, in one to three sentences"),
    },
    required: ["project", "health", "note"],
    run: async (store, args) => {
      const project = findProject(await store.list("project"), need(args, "project"))
      const health = pick<Health>(args, "health", HEALTH_KEYS)
      if (!health) throw new AgentError("health is required.")
      const now = new Date().toISOString()
      const update = { id: generateId(), health, note: need(args, "note"), createdAt: now }
      await store.change("project", project.id, (p) => ({
        ...p,
        updates: [update, ...(p.updates ?? [])],
        updatedAt: now,
      }))
      await store.log("post_project_update", `${project.name}: ${HEALTH[health].label}`)
      return "Posted."
    },
  },
  npao_overview: {
    description:
      "Start here to work as the NPAO agent. Lists the owner's own open tasks in the order to do them (Necessity, Anxiety, Priority, Opportunity, then score), which ones still have a guessed category or time, each goal with whether it will be met, and the time already planned. Correct guesses with update_task.",
    properties: { company: COMPANY },
    readOnly: true,
    run: async (store, args) => {
      const [companies, projects, tasks, goals, schedules] = await Promise.all([
        store.list("business"),
        store.list("project"),
        store.list("task"),
        store.list("goal"),
        store.list("schedule"),
      ])
      const ref = str(args, "company")
      const company = ref && findCompany(companies, ref)
      const guesses = guessAll(tasks)
      const ranked = rankTasks(tasks, projects)
      const waiting = waitingOn(ranked, tasks)
      const blocks = schedules[0]?.blocks ?? []
      const now = new Date()
      const shown = ranked.filter((r) => !company || projects.find((p) => p.id === r.task.projectId)?.businessId === company.id)
      return {
        order: shown.slice(0, 100).map(({ task, category, minutes, score }) => ({
          id: task.id,
          title: task.title,
          project: projects.find((p) => p.id === task.projectId)?.name,
          category,
          category_is_a_guess: task.npao ? undefined : guesses.get(task.id)?.why,
          minutes,
          minutes_is_a_guess: task.minutes ? undefined : true,
          score,
          due: day(task.dueDate),
          waits_for: waiting.get(task.id)?.title,
          planned: blocks.filter((b) => b.taskId === task.id && new Date(b.end) > now).map((b) => `${b.start} to ${b.end}`),
        })),
        total: shown.length,
        goals: goals.map((goal) => {
          const status = goalStatus(goal, ranked, tasks, blocks, now)
          return {
            goal: goal.title,
            deadline: day(goal.deadline),
            tasks_done: `${status.done} of ${status.total}`,
            work_left: formatMinutes(status.left),
            not_planned_before_deadline: status.short > 0 ? formatMinutes(status.short) : undefined,
            last_planned_block_ends: status.finish?.toISOString(),
          }
        }),
        note: "Times are UTC. The plan itself is made in the app: Calendar, Plan my time. It uses the owner's calendar, which keys cannot read.",
      }
    },
  },
  add_goal: {
    description: "Set a goal with a deadline. It is reached when every task in its projects is done. Ask the owner for the date.",
    properties: {
      title: text("The result, in a few words"),
      deadline: text("YYYY-MM-DD"),
      projects: { type: "array", items: { type: "string" }, description: "Project names or ids" },
    },
    required: ["title", "deadline", "projects"],
    run: async (store, args) => {
      const [projects, goals] = await Promise.all([store.list("project"), store.list("goal")])
      const title = need(args, "title", 200)
      if (goals.some((g) => g.title.toLowerCase() === title.toLowerCase())) throw new AgentError(`${title} already exists.`)
      const deadline = dueDate({ due: need(args, "deadline") })!
      if (!Array.isArray(args.projects) || args.projects.length === 0 || args.projects.length > 50) {
        throw new AgentError("projects must list at least one project.")
      }
      const picked = args.projects.map((ref) => findProject(projects, String(ref)))
      const now = new Date().toISOString()
      const goal: Goal = {
        id: generateId(),
        title,
        deadline,
        projectIds: [...new Set(picked.map((p) => p.id))],
        createdAt: now,
        updatedAt: now,
      }
      await store.add("goal", goal)
      await store.log("add_goal", title)
      return { id: goal.id, title, deadline: day(deadline), projects: picked.map((p) => p.name) }
    },
  },
  weekly_brief: {
    description: "What needs attention across every company: late work, what is due this week, projects at risk, and approvals waiting.",
    properties: {},
    readOnly: true,
    run: async (store) => {
      const [companies, projects, tasks, agents, work] = await Promise.all([
        store.list("business"),
        store.list("project"),
        store.list("task"),
        store.list("agent"),
        store.list("work"),
      ])
      const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
      const due = (bucket: string) =>
        tasks
          .filter((t) => dueBucket(t) === bucket)
          .sort(byDueThenPriority)
          .slice(0, 40)
          .map((t) => showTask(t, projects, agents, tasks))
      return {
        overdue: due("overdue"),
        due_today: due("today"),
        due_next_7_days: due("week"),
        projects_needing_attention: projects.filter(needsAttention).map((p) => showProject(p, companies, tasks)),
        finished_last_7_days: tasks.filter((t) => t.status === "completed" && t.updatedAt >= weekAgo).map((t) => t.title),
        waiting_for_owner_approval: work.filter((w) => w.status === "waiting").map((w) => w.title),
      }
    },
  },
}

export const TOOL_LIST = Object.entries(TOOLS).map(([name, tool]) => ({
  name,
  description: tool.description,
  inputSchema: {
    type: "object",
    properties: tool.properties,
    required: tool.required ?? [],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: Boolean(tool.readOnly), destructiveHint: false, openWorldHint: false },
}))
