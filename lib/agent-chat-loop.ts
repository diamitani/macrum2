import { compilePalPrompt, type PalContext } from "@/lib/pal/compile"
import { defaultManifest, normalizeManifest, parseManifestYaml, type PalManifest } from "@/lib/pal/schema"
import { BUILTIN_TOOLS, needsApproval, runBuiltinTool, type CmsDoc, type ToolMutation } from "@/lib/agent-workspace-tools"
import { composioEntityId, composioKey, executeComposioTool, listToolkitTools, toOpenAiTools } from "@/lib/composio-server"
import { openRouterChat, type ChatMessage, type OpenAiTool } from "@/lib/openrouter"
import type { Agent } from "@/lib/agents"

export interface ChatRequestBody {
  agent?: Agent & { palYaml?: string; model?: string }
  manifest?: PalManifest
  messages?: { role: "user" | "assistant"; content: string }[]
  context?: PalContext
  cmsDocs?: CmsDoc[]
  resume?: {
    decision: "approve" | "reject"
    toolCall: { id: string; name: string; arguments: Record<string, unknown> }
    messages: ChatMessage[]
  }
}

export type SseEvent =
  | { type: "trace"; step: number; title: string; content: string }
  | { type: "token"; text: string }
  | { type: "tool_call"; name: string; arguments: Record<string, unknown> }
  | { type: "tool_result"; name: string; result: unknown; mutation?: ToolMutation; cmsMutation?: CmsDoc }
  | { type: "approval_required"; toolCall: { id: string; name: string; arguments: Record<string, unknown> }; messages: ChatMessage[] }
  | { type: "error"; error: string; setupRequired?: boolean }
  | { type: "done"; model: string }

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const value = JSON.parse(raw || "{}")
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function manifestFor(body: ChatRequestBody): PalManifest {
  if (body.manifest) return normalizeManifest(body.manifest)
  if (body.agent?.palYaml) {
    try {
      return parseManifestYaml(body.agent.palYaml)
    } catch {
      // Fall through to a generated manifest.
    }
  }
  return defaultManifest({
    name: body.agent?.name || "Agent",
    role: body.agent?.role || "Assistant",
    instructions: body.agent?.instructions || "",
    company: body.context?.company?.name,
  })
}

export async function runAgentLoop(input: {
  req: Request
  userId: string
  token: string
  openRouterKey: string
  body: ChatRequestBody
  emit: (event: SseEvent) => void
}) {
  const manifest = manifestFor(input.body)
  if (input.body.agent?.model) manifest.backend.model_config.model = input.body.agent.model
  const compiled = compilePalPrompt(manifest, input.body.context ?? {})
  input.emit({ type: "trace", step: 0, title: "PAL Manifest", content: compiled.yaml })

  const composio = composioKey(input.req)
  let tools: OpenAiTool[] = [...BUILTIN_TOOLS]
  if (composio.key && manifest.backend.composio_toolkits.length) {
    try {
      const remote = await listToolkitTools(composio.key, manifest.backend.composio_toolkits)
      tools = [...tools, ...toOpenAiTools(remote)]
      input.emit({ type: "trace", step: 1, title: "Composio tools", content: remote.map((tool) => tool.slug).join(", ") || "none" })
    } catch (error) {
      input.emit({
        type: "trace",
        step: 1,
        title: "Composio tools",
        content: error instanceof Error ? error.message : "Could not load Composio tools.",
      })
    }
  }

  const history: ChatMessage[] = input.body.resume?.messages?.length
    ? [...input.body.resume.messages]
    : [
        { role: "system", content: compiled.prompt },
        ...(input.body.messages ?? []).map((message) => ({ role: message.role, content: message.content })),
      ]

  if (input.body.resume) {
    const pending = input.body.resume.toolCall
    if (input.body.resume.decision === "reject") {
      history.push({
        role: "tool",
        tool_call_id: pending.id,
        content: "The owner rejected this action. Do not retry it unless they ask.",
      })
    } else {
      const executed = await executeTool({
        ...input,
        name: pending.name,
        args: pending.arguments,
        cmsDocs: input.body.cmsDocs ?? [],
      })
      input.emit({ type: "tool_result", name: pending.name, ...executed })
      history.push({ role: "tool", tool_call_id: pending.id, content: JSON.stringify(executed.result).slice(0, 8000) })
    }
  }

  let modelUsed = manifest.backend.model_config.model
  for (let step = 0; step < 6; step++) {
    const reply = await openRouterChat({
      key: input.openRouterKey,
      model: manifest.backend.model_config.model,
      fallbacks: manifest.backend.model_config.fallbacks,
      messages: history,
      tools,
    })
    modelUsed = reply.model
    const message = reply.message
    if (message.content) input.emit({ type: "token", text: message.content })
    history.push({
      role: "assistant",
      content: message.content || "",
      tool_calls: message.tool_calls,
    })
    const calls = message.tool_calls ?? []
    if (calls.length === 0) {
      input.emit({ type: "done", model: modelUsed })
      return
    }
    for (const call of calls) {
      const args = parseArgs(call.function.arguments)
      input.emit({ type: "tool_call", name: call.function.name, arguments: args })
      if (needsApproval(call.function.name, manifest.backend.approval_rules)) {
        input.emit({
          type: "approval_required",
          toolCall: { id: call.id, name: call.function.name, arguments: args },
          messages: history,
        })
        return
      }
      const executed = await executeTool({
        ...input,
        name: call.function.name,
        args,
        cmsDocs: input.body.cmsDocs ?? [],
      })
      input.emit({ type: "tool_result", name: call.function.name, ...executed })
      history.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(executed.result).slice(0, 8000) })
    }
  }
  input.emit({ type: "done", model: modelUsed })
}

async function executeTool(input: {
  req: Request
  userId: string
  token: string
  name: string
  args: Record<string, unknown>
  cmsDocs: CmsDoc[]
}) {
  const builtin = BUILTIN_TOOLS.some((tool) => tool.function.name === input.name)
  if (builtin) {
    return runBuiltinTool({
      token: input.token,
      userId: input.userId,
      name: input.name,
      args: input.args,
      cmsDocs: input.cmsDocs,
    })
  }
  const composio = composioKey(input.req)
  if (!composio.key) throw new Error("This tool needs a Composio key.")
  const result = await executeComposioTool(composio.key, input.name, composioEntityId(input.userId), input.args)
  return { result }
}
