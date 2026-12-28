"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useBusinesses } from "@/context/business-context"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { apiFetch } from "@/lib/api-fetch"
import { AGENT_CHAT_KEY, byokHeaders } from "@/lib/agent-byok"
import type { Agent } from "@/lib/agents"
import { defaultManifest, manifestToYaml } from "@/lib/pal/schema"
import type { PalContext } from "@/lib/pal/compile"

interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

interface TraceItem {
  title: string
  content: string
}

interface PendingApproval {
  toolCall: { id: string; name: string; arguments: Record<string, unknown> }
  messages: unknown[]
}

interface AgentChatPanelProps {
  agent: Agent
  /** Extra desk context sent with every turn. */
  desk?: PalContext
  compact?: boolean
}

/** Conversation with one agent, including tool approvals. Used on the agent page and each department desk. */
export function AgentChatPanel({ agent, desk, compact = false }: AgentChatPanelProps) {
  const { getBusiness } = useBusinesses()
  const { pagesFor } = useEntityWorkspace()
  const company = getBusiness(agent.businessId)
  const [threadId, setThreadId] = useState("default")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [trace, setTrace] = useState<TraceItem[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [pending, setPending] = useState<PendingApproval | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const yaml = agent.palYaml || manifestToYaml(defaultManifest({
    name: agent.name,
    role: agent.role,
    instructions: agent.instructions,
    company: company?.name,
  }))
  const model = agent.model || "openrouter/free"
  const storageKey = `${AGENT_CHAT_KEY}:${agent.id}:${threadId}`

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      setMessages(raw ? (JSON.parse(raw) as ChatMessage[]) : [])
    } catch {
      setMessages([])
    }
  }, [storageKey])

  const cmsDocs = useMemo(() => {
    return pagesFor({ entityType: "company", entityId: agent.businessId }).map((page) => ({
      id: page.id,
      title: page.title,
      body: page.body,
      status: page.status,
    }))
  }, [agent.businessId, pagesFor])

  const persist = (next: ChatMessage[]) => {
    setMessages(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Keep the thread in memory if storage is full.
    }
  }

  const readStream = async (res: Response, history: ChatMessage[]) => {
    const reader = res.body?.getReader()
    if (!reader) throw new Error("The agent did not stream a reply.")
    const decoder = new TextDecoder()
    let buffer = ""
    let assistant = ""
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const parts = buffer.split("\n\n")
      buffer = parts.pop() ?? ""
      for (const part of parts) {
        const line = part.replace(/^data: /, "").trim()
        if (!line) continue
        const event = JSON.parse(line) as {
          type: string
          title?: string
          content?: string
          text?: string
          name?: string
          error?: string
          toolCall?: PendingApproval["toolCall"]
          messages?: unknown[]
        }
        if (event.type === "trace") setTrace((prev) => [...prev, { title: event.title || "Trace", content: event.content || "" }])
        if (event.type === "token" && event.text) {
          assistant += event.text
          persist([...history, { role: "assistant", content: assistant }])
        }
        if (event.type === "tool_call" && event.name) setTools((prev) => [...prev, event.name!])
        if (event.type === "approval_required" && event.toolCall) {
          setPending({ toolCall: event.toolCall, messages: event.messages ?? [] })
        }
        if (event.type === "error") setError(event.error || "The agent failed.")
      }
    }
  }

  const context: PalContext = {
    company: company ? { id: company.id, name: company.name, description: company.description } : undefined,
    cmsNotes: cmsDocs,
    ...desk,
  }

  const send = async () => {
    if (!draft.trim()) return
    setBusy(true)
    setError(null)
    setPending(null)
    const history = [...messages, { role: "user" as const, content: draft.trim() }]
    persist(history)
    setDraft("")
    try {
      const res = await apiFetch("/api/agents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          agent: { ...agent, palYaml: yaml, model },
          messages: history,
          context,
          cmsDocs,
        }),
      })
      if (res.status === 402) {
        const data = await res.json()
        setError(data.hint || data.error)
        return
      }
      if (!res.ok) throw new Error("The agent chat failed.")
      await readStream(res, history)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The agent chat failed.")
    } finally {
      setBusy(false)
    }
  }

  const decide = async (decision: "approve" | "reject") => {
    if (!pending) return
    setBusy(true)
    try {
      const res = await apiFetch("/api/agents/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          agent: { ...agent, palYaml: yaml, model },
          resume: { decision, toolCall: pending.toolCall, messages: pending.messages },
          cmsDocs,
        }),
      })
      setPending(null)
      await readStream(res, messages)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {!compact && (
        <div className="flex gap-2">
          <Input value={threadId} onChange={(event) => setThreadId(event.target.value || "default")} aria-label="Thread name" />
          <Button
            variant="outline"
            onClick={() => {
              persist([])
              setTrace([])
              setTools([])
            }}
          >
            New thread
          </Button>
        </div>
      )}
      <div className={compact ? "min-h-[14rem] space-y-2 overflow-y-auto rounded-md border bg-background p-3" : "min-h-[18rem] space-y-2 rounded-md border p-3"}>
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ask {agent.name} to work this desk. Replies stay here until you approve any tool that changes records.
          </p>
        )}
        {messages.map((message, index) => (
          <div key={index} className={message.role === "user" ? "text-right" : ""}>
            <p className="inline-block max-w-[90%] whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm">{message.content}</p>
          </div>
        ))}
      </div>
      {tools.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {tools.map((name, index) => (
            <span key={`${name}-${index}`} className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-secondary-foreground">
              {name}
            </span>
          ))}
        </div>
      )}
      {pending && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
          <p className="font-medium">Approval needed: {pending.toolCall.name}</p>
          <pre className="mt-2 overflow-x-auto text-xs">{JSON.stringify(pending.toolCall.arguments, null, 2)}</pre>
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={() => void decide("approve")} disabled={busy}>
              Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => void decide("reject")} disabled={busy}>
              Dismiss
            </Button>
          </div>
        </div>
      )}
      {!compact && trace.length > 0 && (
        <details className="rounded-md border p-2 text-xs">
          <summary className="cursor-pointer font-medium">Run trace</summary>
          <div className="mt-2 space-y-2">
            {trace.map((item, index) => (
              <pre key={index} className="whitespace-pre-wrap">
                {item.title}: {item.content}
              </pre>
            ))}
          </div>
        </details>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}{" "}
          <a href="/agents/setup" className="underline">
            Open backend setup
          </a>
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={compact ? 2 : 3}
          placeholder={`Ask ${agent.name}…`}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              void send()
            }
          }}
        />
        <Button onClick={() => void send()} disabled={busy || !draft.trim()} className="sm:self-end">
          Send
        </Button>
      </div>
    </div>
  )
}
