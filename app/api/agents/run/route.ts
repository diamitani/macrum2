import { AiError, aiConfig, aiErrorResponse, aiNotConfiguredResponse, chat, jsonResponse } from "@/lib/ai"
import { MAX_OUTPUT, agentBrief, type Agent } from "@/lib/agents"
import { requireOwner } from "@/lib/require-owner"

/** "Run now": one agent does one task and hands back a draft. The app always files it for approval. */
export const runtime = "nodejs"
export const maxDuration = 60

interface Body {
  agent?: Agent
  company?: { name: string; description?: string }
  project?: { name: string; description?: string }
  task?: { title: string; description?: string }
  sentBack?: { output: string; feedback?: string }
}

export async function POST(req: Request) {
  const denied = await requireOwner(req)
  if (denied) return denied
  if (!aiConfig().configured) return aiNotConfiguredResponse()
  const body = (await req.json().catch(() => null)) as Body | null
  if (!body?.agent?.name || !body.task?.title) return aiErrorResponse("Choose an agent and a task.", 400)

  const { agent, company, project, task, sentBack } = body
  try {
    const output = await chat([
      { role: "system", content: agentBrief(agent, company) },
      {
        role: "user",
        content: JSON.stringify({
          project: project && { name: project.name, description: project.description },
          task: { title: task.title, details: task.description },
          sent_back: sentBack && { your_last_version: sentBack.output, what_to_change: sentBack.feedback },
        }).slice(0, 60_000),
      },
    ], 55_000)
    return jsonResponse({ output: output.slice(0, MAX_OUTPUT) })
  } catch (error) {
    return aiErrorResponse(error instanceof AiError ? error.message : "The agent could not finish. Try again.")
  }
}
