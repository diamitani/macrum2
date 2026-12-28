"use client"

import { createContext, useContext } from "react"
import { useCloudList } from "@/context/cloud-context"
import { useTasks } from "@/context/task-context"
import { TEAM, type Agent, type Work } from "@/lib/agents"
import { generateId } from "@/lib/utils"
import { sideOf, type Side } from "@/lib/sides"

type NewAgent = Omit<Agent, "id" | "createdAt" | "updatedAt">
interface AgentContextType {
  agents: Agent[]
  /** Everything agents handed in, newest first. */
  work: Work[]
  waiting: Work[]
  isLoading: boolean
  addAgent: (agent: NewAgent) => Agent
  /** Adds the standard line-up for a company, skipping roles it already has. */
  addTeam: (company: { id: string; side?: Side }) => number
  updateAgent: (id: string, updates: Partial<NewAgent>) => void
  /** Removes the agent. Its open tasks go back to you; its past work stays. */
  deleteAgent: (id: string) => void
  addWork: (work: Omit<Work, "id" | "createdAt">) => void
  /** Accepts the work and finishes its task. */
  approve: (item: Work, editedOutput?: string) => Promise<void>
  /** Returns the work to the agent with what to change. */
  sendBack: (item: Work, feedback: string) => Promise<void>
  /** Closes the work without accepting it. The task goes back to to-do. */
  dismiss: (item: Work) => Promise<void>
}

const AgentContext = createContext<AgentContextType | undefined>(undefined)

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [agents, setAgents, isLoading] = useCloudList<Agent>("agent")
  const [savedWork, setWork] = useCloudList<Work>("work")
  const { tasks, updateTask } = useTasks()
  const work = [...savedWork].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const make = (agent: NewAgent): Agent => {
    const now = new Date().toISOString()
    return { ...agent, id: generateId(), createdAt: now, updatedAt: now }
  }
  const decide = (item: Work, changes: Partial<Work>) =>
    setWork((prev) =>
      prev.map((w) => (w.id === item.id ? { ...w, ...changes, decidedAt: new Date().toISOString() } : w)),
    )
  const moveTask = async (item: Work, status: "completed" | "todo") => {
    if (item.taskId && tasks.some((t) => t.id === item.taskId)) await updateTask(item.taskId, { status })
  }

  const value: AgentContextType = {
    agents,
    work,
    waiting: work.filter((w) => w.status === "waiting"),
    isLoading,
    addAgent: (agent) => {
      const added = make(agent)
      setAgents((prev) => [...prev, added])
      return added
    },
    addTeam: (company) => {
      const existing = new Set(agents.filter((a) => a.businessId === company.id).map((a) => a.role))
      const added = TEAM[sideOf(company)]
        .filter((r) => !existing.has(r.role))
        .map((r) => make({ ...r, name: r.role, businessId: company.id, autonomy: "ask", status: "active" }))
      if (added.length) setAgents((prev) => [...prev, ...added])
      return added.length
    },
    updateAgent: (id, updates) =>
      setAgents((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a)),
      ),
    deleteAgent: (id) => {
      for (const task of tasks) if (task.agentId === id) void updateTask(task.id, { agentId: undefined }, true)
      setAgents((prev) => prev.filter((a) => a.id !== id))
    },
    addWork: (item) =>
      setWork((prev) => [...prev, { ...item, id: generateId(), createdAt: new Date().toISOString() }]),
    approve: async (item, editedOutput) => {
      decide(item, { status: "approved", ...(editedOutput === undefined ? {} : { output: editedOutput }) })
      await moveTask(item, "completed")
    },
    sendBack: async (item, feedback) => {
      decide(item, { status: "returned", feedback })
      await moveTask(item, "todo")
    },
    dismiss: async (item) => {
      decide(item, { status: "dismissed" })
      await moveTask(item, "todo")
    },
  }
  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}

export function useAgents() {
  const context = useContext(AgentContext)
  if (!context) throw new Error("useAgents must be used within an AgentProvider")
  return context
}
