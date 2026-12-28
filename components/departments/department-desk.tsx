"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { AgentChatPanel } from "@/components/agents/agent-chat-panel"
import { ApprovalCard } from "@/components/agents/approvals"
import { CompanyTeam } from "@/components/agents/company-team"
import { DailyBriefing } from "@/components/ai/daily-briefing"
import { HealthBadge } from "@/components/health-badge"
import { NpaoAgentCard } from "@/components/npao/npao-agent-card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useOpenTask } from "@/components/tasks/fields"
import { useAgents } from "@/context/agent-context"
import { useBusinesses, type Business } from "@/context/business-context"
import { useCloudList } from "@/context/cloud-context"
import { useDeals } from "@/context/deal-context"
import { useFeatures } from "@/context/features-context"
import { useProjects, type Project } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { AUTONOMY, type Agent } from "@/lib/agents"
import { apiFetch } from "@/lib/api-fetch"
import { isOpenDeal, weightedDealValue } from "@/lib/crm"
import {
  agentsForDepartment,
  departmentBrief,
  tasksForDepartment,
  workForDepartment,
  type Department,
} from "@/lib/departments"
import { currentHealth, needsAttention } from "@/lib/health"
import { byDueThenPriority, dueBucket } from "@/lib/tasks"
import { formatDealAmount, type Deal } from "@/types/deal"
import { cn } from "@/lib/utils"
import { toast } from "@/components/ui/use-toast"

interface Expense {
  id: string
  amount: number
  status: "pending" | "approved" | "rejected"
  description: string
  businessId?: string
}

export function DepartmentDesk({ department }: { department: Department }) {
  const { businesses } = useBusinesses()
  const { projects } = useProjects()
  const { tasks, updateTask } = useTasks()
  const { deals } = useDeals()
  const { agents, work, waiting } = useAgents()
  const { ai } = useFeatures()
  const openTask = useOpenTask()
  const [expenses] = useCloudList<Expense>("expense")
  const deskAgents = agentsForDepartment(agents, department)
  const deskWork = workForDepartment(waiting, agents, department)
  const deskTasks = tasksForDepartment(tasks, agents, department).filter((task) => task.status !== "completed")
  const [chatAgentId, setChatAgentId] = useState<string>("")
  const chatAgent = deskAgents.find((agent) => agent.id === chatAgentId) ?? deskAgents.find((agent) => agent.status === "active") ?? deskAgents[0]

  const metrics = useMemo(() => {
    const openDeals = deals.filter((deal) => isOpenDeal(deal.stage))
    const pendingSpend = expenses.filter((item) => item.status === "pending").reduce((sum, item) => sum + item.amount, 0)
    const overdue = deskTasks.filter((task) => dueBucket(task) === "overdue").length
    if (department.id === "sales") {
      return [
        { label: "Open pipeline", value: formatDealAmount(openDeals.reduce((sum, deal) => sum + deal.amount, 0)) },
        { label: "Weighted", value: formatDealAmount(deals.reduce((sum, deal) => sum + weightedDealValue(deal), 0)) },
        { label: "Open deals", value: String(openDeals.length) },
        { label: "Waiting on you", value: String(deskWork.length) },
      ]
    }
    if (department.id === "finance") {
      return [
        { label: "Open pipeline", value: formatDealAmount(openDeals.reduce((sum, deal) => sum + deal.amount, 0)) },
        { label: "Closed won", value: formatDealAmount(deals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + deal.amount, 0)) },
        { label: "Pending expenses", value: formatDealAmount(pendingSpend) },
        { label: "Waiting on you", value: String(deskWork.length) },
      ]
    }
    if (department.id === "product") {
      return [
        { label: "Open projects", value: String(projects.filter((project) => project.status !== "completed").length) },
        { label: "Need attention", value: String(projects.filter(needsAttention).length) },
        { label: "Open tasks", value: String(deskTasks.length) },
        { label: "Waiting on you", value: String(deskWork.length) },
      ]
    }
    return [
      { label: "Companies", value: String(businesses.length) },
      { label: "Open tasks", value: String(deskTasks.length) },
      { label: "Late", value: String(overdue) },
      { label: "Waiting on you", value: String(deskWork.length) },
    ]
  }, [businesses.length, deals, department.id, deskTasks, deskWork.length, expenses, projects])

  const dueNow = deskTasks.filter((task) => ["overdue", "today"].includes(dueBucket(task))).sort(byDueThenPriority)
  const attention = projects.filter(needsAttention)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const briefing = {
    overdue: tasks
      .filter((task) => task.status !== "completed" && task.dueDate && new Date(task.dueDate) < today)
      .map((task) => ({ title: task.title, dueDate: task.dueDate, projectName: projects.find((project) => project.id === task.projectId)?.name })),
    dueToday: tasks
      .filter((task) => {
        if (task.status === "completed" || !task.dueDate) return false
        const due = new Date(task.dueDate)
        return due.getFullYear() === today.getFullYear() && due.getMonth() === today.getMonth() && due.getDate() === today.getDate()
      })
      .map((task) => ({ title: task.title, dueDate: task.dueDate, projectName: projects.find((project) => project.id === task.projectId)?.name })),
    pipeline: {
      totalProjects: projects.length,
      inProgress: projects.filter((project) => project.status === "in-progress").length,
      overdueCount: dueNow.filter((task) => dueBucket(task) === "overdue").length,
    },
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-8">
      <header className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{department.desk}</p>
          <h1 className="mt-2 font-display text-4xl font-medium tracking-tight md:text-5xl">{department.name}</h1>
          <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-muted-foreground">{department.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {department.records.map((item) => (
            <Button key={item.href} asChild variant="outline" size="sm">
              <Link href={item.href}>{item.label}</Link>
            </Button>
          ))}
        </div>
      </header>

      <section aria-label="Department metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => (
          <div key={item.label} className="rounded-lg border bg-card px-4 py-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</p>
            <p className="mt-2 font-display text-3xl tracking-tight">{item.value}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <section aria-labelledby="desk-agents" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="desk-agents" className="font-display text-2xl tracking-tight">
                Assigned agents
              </h2>
              <p className="text-sm text-muted-foreground">Role, status, next task, and one-click dispatch.</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/agents">Full roster</Link>
            </Button>
          </div>
          {department.id === "executive" && <NpaoAgentCard />}
          {deskAgents.length === 0 ? (
            <EmptyAgents department={department} businesses={businesses} />
          ) : (
            <ul className="divide-y rounded-lg border">
              {deskAgents.map((agent) => (
                <DeskAgentRow
                  key={agent.id}
                  agent={agent}
                  selected={chatAgent?.id === agent.id}
                  onChat={() => setChatAgentId(agent.id)}
                />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="desk-chat" className="rounded-lg border bg-card p-4 md:p-5">
          <h2 id="desk-chat" className="font-display text-2xl tracking-tight">
            Command
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Talk to this desk&apos;s agent with the department&apos;s records in view.
          </p>
          {chatAgent ? (
            <div className="mt-4 space-y-3">
              {deskAgents.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {deskAgents.map((agent) => (
                    <Button
                      key={agent.id}
                      size="sm"
                      variant={chatAgent.id === agent.id ? "default" : "outline"}
                      onClick={() => setChatAgentId(agent.id)}
                    >
                      {agent.name}
                    </Button>
                  ))}
                </div>
              )}
              <AgentChatPanel
                agent={chatAgent}
                compact
                desk={{
                  department: {
                    id: department.id,
                    name: department.name,
                    brief: departmentBrief(department),
                    snapshot: metrics.map((item) => `${item.label}: ${item.value}`).join("; "),
                  },
                }}
              />
            </div>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">
              Add an agent for this desk, then chat from here.{" "}
              <Link href="/agents" className="underline">
                Open the agent roster
              </Link>
              .
            </p>
          )}
        </section>
      </div>

      <section aria-labelledby="desk-approvals" className="space-y-4">
        <h2 id="desk-approvals" className="font-display text-2xl tracking-tight">
          Activity and approval queue
        </h2>
        {deskWork.length === 0 ? (
          <p className="rounded-lg border px-4 py-6 text-sm text-muted-foreground">Nothing waiting on this desk.</p>
        ) : (
          <div className="space-y-4">
            {deskWork.map((item) => (
              <ApprovalCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="desk-work" className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border p-4 md:p-5">
          <h2 id="desk-work" className="font-display text-2xl tracking-tight">
            Active work
          </h2>
          {dueNow.length === 0 && deskTasks.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No open tasks on this desk.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {(dueNow.length ? dueNow : deskTasks).slice(0, 8).map((task) => (
                <li key={task.id} className="flex items-center gap-3 py-2">
                  <Checkbox
                    checked={false}
                    onCheckedChange={() => updateTask(task.id, { status: "completed" })}
                    aria-label={`Done: ${task.title}`}
                  />
                  <button type="button" className="min-w-0 flex-1 truncate text-left font-medium hover:underline" onClick={() => openTask(task.id)}>
                    {task.title}
                  </button>
                  {dueBucket(task) === "overdue" && <span className="text-sm text-destructive">Late</span>}
                </li>
              ))}
            </ul>
          )}
          <Button asChild variant="link" className="mt-2 h-auto p-0">
            <Link href="/tasks">All tasks</Link>
          </Button>
        </div>

        <DeskRecords department={department} attention={attention} deals={deals} expenses={expenses} businesses={businesses} />
      </section>

      {department.id === "executive" && ai && <DailyBriefing input={briefing} />}
    </div>
  )
}

function EmptyAgents({ department, businesses }: { department: Department; businesses: Business[] }) {
  const company = businesses[0]
  return (
    <div className="rounded-lg border p-5">
      <p className="text-sm text-muted-foreground">
        No {department.name.toLowerCase()} agent is on this desk yet.
        {department.id === "finance" ? " Add a Finance agent from a company team, or staff a ready-made team and edit a role." : " Staff a company team to put agents here."}
      </p>
      {company && (
        <div className="mt-4">
          <CompanyTeam company={company} />
        </div>
      )}
    </div>
  )
}

function DeskAgentRow({ agent, selected, onChat }: { agent: Agent; selected: boolean; onChat: () => void }) {
  const { work, addWork } = useAgents()
  const { tasks, updateTask } = useTasks()
  const { getProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const { ai } = useFeatures()
  const [running, setRunning] = useState(false)
  const company = getBusiness(agent.businessId)
  const waiting = new Set(work.filter((item) => item.agentId === agent.id && item.status === "waiting").map((item) => item.taskId))
  const open = tasks.filter((task) => task.agentId === agent.id && task.status !== "completed" && !waiting.has(task.id)).sort(byDueThenPriority)
  const next = open[0]
  const paused = agent.status === "paused"

  const run = async () => {
    if (!company || !next) return
    setRunning(true)
    try {
      const last = work.find((item) => item.taskId === next.id)
      const res = await apiFetch("/api/agents/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent,
          company: { name: company.name, description: company.description },
          project: getProject(next.projectId),
          task: next,
          sentBack: last?.status === "returned" ? { output: last.output, feedback: last.feedback } : undefined,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { output?: string; error?: string }
      if (!res.ok || !data.output) throw new Error(data.error ?? "The agent could not finish. Try again.")
      addWork({
        agentId: agent.id,
        businessId: company.id,
        projectId: next.projectId,
        taskId: next.id,
        title: next.title,
        summary: "Written in one go inside Macrum. Check facts before you use it.",
        output: data.output,
        status: "waiting",
      })
      await updateTask(next.id, { status: "in-review" })
    } catch (error) {
      toast({
        title: `${agent.name} did not finish`,
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      })
    } finally {
      setRunning(false)
    }
  }

  const dispatch = async () => {
    const unassigned = tasks
      .filter((task) => !task.agentId && task.status !== "completed" && (!company || task.businessId === company.id || getProject(task.projectId)?.businessId === company.id))
      .sort(byDueThenPriority)[0]
    if (!unassigned) {
      toast({ title: "No open task to hand over", description: "Create a task, then dispatch it from this desk." })
      return
    }
    await updateTask(unassigned.id, { agentId: agent.id, status: "todo" })
    toast({ title: `${agent.name} has ${unassigned.title}` })
  }

  return (
    <li className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-center", selected && "bg-muted/40")}>
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {agent.name}
          <span className="font-normal text-muted-foreground"> · {agent.role}</span>
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {paused ? "Paused" : next ? `Next: ${next.title}` : waiting.size ? "Waiting for your approval" : "No tasks yet"}
          {company ? ` · ${company.name}` : ""}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {paused ? "Paused" : "Active"} · {AUTONOMY[agent.autonomy].label}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void dispatch()} disabled={paused}>
          Dispatch task
        </Button>
        {ai && next && !paused && (
          <Button size="sm" variant="outline" onClick={() => void run()} disabled={running}>
            {running ? "Working…" : "Run next"}
          </Button>
        )}
        <Button size="sm" variant={selected ? "default" : "secondary"} onClick={onChat}>
          Chat
        </Button>
        <Button size="sm" variant="ghost" asChild>
          <Link href={`/agents/${agent.id}`}>Open</Link>
        </Button>
      </div>
    </li>
  )
}

function DeskRecords({
  department,
  attention,
  deals,
  expenses,
  businesses,
}: {
  department: Department
  attention: Project[]
  deals: Deal[]
  expenses: Expense[]
  businesses: Business[]
}) {
  if (department.id === "sales" || department.id === "finance") {
    const openDeals = deals.filter((deal) => isOpenDeal(deal.stage)).slice(0, 8)
    const rows = department.id === "finance" ? expenses.slice(0, 8) : openDeals
    return (
      <div className="rounded-lg border p-4 md:p-5">
        <h2 className="font-display text-2xl tracking-tight">{department.id === "finance" ? "Expenses" : "Open deals"}</h2>
        {rows.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nothing here yet.</p>
        ) : (
          <ul className="mt-4 divide-y">
            {department.id === "finance"
              ? expenses.slice(0, 8).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="truncate">{item.description}</span>
                    <span>{formatDealAmount(item.amount)}</span>
                  </li>
                ))
              : openDeals.map((deal) => (
                  <li key={deal.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link href={`/deals/${deal.id}`} className="truncate font-medium hover:underline">
                      {deal.name}
                    </Link>
                    <span>{formatDealAmount(deal.amount)}</span>
                  </li>
                ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-lg border p-4 md:p-5">
      <h2 className="font-display text-2xl tracking-tight">Needs attention</h2>
      {attention.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No flagged projects.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {attention.slice(0, 8).map((project) => (
            <li key={project.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <Link href={`/projects/${project.id}`} className="font-medium hover:underline">
                  {project.name}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {project.updates?.[0]?.note || businesses.find((company) => company.id === project.businessId)?.name}
                </p>
              </div>
              <HealthBadge health={currentHealth(project)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
