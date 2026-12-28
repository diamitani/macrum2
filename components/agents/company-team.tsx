"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { AgentDialog } from "@/components/agents/agent-dialog"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/use-toast"
import { useAgents } from "@/context/agent-context"
import type { Business } from "@/context/business-context"
import { useFeatures } from "@/context/features-context"
import { useProjects } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { AUTONOMY, trackRecord, type Agent } from "@/lib/agents"
import { apiFetch } from "@/lib/api-fetch"
import { byDueThenPriority } from "@/lib/tasks"

/** One company's agents: what each is on, how it is doing, and its on/off switch. */
export function CompanyTeam({ company }: { company: Business }) {
  const { agents, addTeam } = useAgents()
  const [dialog, setDialog] = useState<{ agent?: Agent } | null>(null)
  const team = agents.filter((a) => a.businessId === company.id)

  return (
    <div>
      {team.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {team.map((agent) => (
            <AgentRow key={agent.id} agent={agent} company={company} onEdit={() => setDialog({ agent })} />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border p-6 text-sm text-muted-foreground">
          No agents work for {company.name} yet. Start with a ready-made team and adjust it, or add one yourself.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {team.length === 0 && (
          <Button size="sm" onClick={() => toast({ title: `${addTeam(company)} agents joined ${company.name}` })}>
            Add a ready-made team
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setDialog({})}>
          Add agent
        </Button>
      </div>
      <AgentDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        company={company}
        agent={dialog?.agent}
      />
    </div>
  )
}

function AgentRow({ agent, company, onEdit }: { agent: Agent; company: Business; onEdit: () => void }) {
  const { work, updateAgent, addWork } = useAgents()
  const { tasks, updateTask } = useTasks()
  const { getProject } = useProjects()
  const { ai } = useFeatures()
  const [isRunning, setIsRunning] = useState(false)

  const waiting = new Set(work.filter((w) => w.agentId === agent.id && w.status === "waiting").map((w) => w.taskId))
  const open = tasks
    .filter((t) => t.agentId === agent.id && t.status !== "completed" && !waiting.has(t.id))
    .sort(byDueThenPriority)
  const next = open[0]
  const record = trackRecord(agent.id, work)
  const paused = agent.status === "paused"

  const run = async () => {
    setIsRunning(true)
    try {
      const last = work.find((w) => w.taskId === next.id)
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
      setIsRunning(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-medium">
          {agent.name}
          {agent.name !== agent.role && <span className="font-normal text-muted-foreground">, {agent.role}</span>}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {paused
            ? "Paused"
            : next
              ? `Next: ${next.title}${open.length > 1 ? ` and ${open.length - 1} more` : ""}`
              : waiting.size > 0
                ? "Waiting for your approval"
                : "No tasks yet"}
        </p>
        {record.earnedAutopilot && agent.autonomy === "ask" && (
          <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">
            You approved {record.approved} of {record.approved + record.returned}. It may be ready for Autopilot.
          </p>
        )}
      </div>
      <span className="text-sm text-muted-foreground">{AUTONOMY[agent.autonomy].label}</span>
      <div className="flex items-center gap-2">
        {ai && next && !paused && (
          <Button size="sm" variant="outline" onClick={run} disabled={isRunning}>
            {isRunning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isRunning ? "Working..." : "Run next task"}
          </Button>
        )}
        <Button size="sm" variant="outline" asChild>
          <Link href={`/agents/${agent.id}`}>Chat</Link>
        </Button>
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${agent.name}`}>
          Edit
        </Button>
        <Switch
          checked={!paused}
          onCheckedChange={(on) => updateAgent(agent.id, { status: on ? "active" : "paused" })}
          aria-label={`${agent.name} is on`}
        />
      </div>
    </li>
  )
}
