"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAgents } from "@/context/agent-context"
import { useBusinesses } from "@/context/business-context"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { apiFetch } from "@/lib/api-fetch"
import { AGENT_CHAT_KEY, byokHeaders } from "@/lib/agent-byok"
import { defaultManifest, FREE_MODELS, manifestToYaml, parseManifestYaml } from "@/lib/pal/schema"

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

export default function AgentChatPage() {
  const params = useParams()
  const id = params.id as string
  const { agents, updateAgent } = useAgents()
  const { getBusiness } = useBusinesses()
  const { pagesFor } = useEntityWorkspace()
  const agent = agents.find((item) => item.id === id)
  const company = agent ? getBusiness(agent.businessId) : undefined
  const [threadId, setThreadId] = useState("default")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [trace, setTrace] = useState<TraceItem[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [pending, setPending] = useState<PendingApproval | null>(null)
  const [busy, setBusy] = useState(false)
  const [yaml, setYaml] = useState("")
  const [model, setModel] = useState("openrouter/free")
  const [error, setError] = useState<string | null>(null)

  const storageKey = `${AGENT_CHAT_KEY}:${id}:${threadId}`

  useEffect(() => {
    if (!agent) return
    const manifest = defaultManifest({
      name: agent.name,
      role: agent.role,
      instructions: agent.instructions,
      company: company?.name,
    })
    setYaml((agent as { palYaml?: string }).palYaml || manifestToYaml(manifest))
    setModel((agent as { model?: string }).model || "openrouter/free")
  }, [agent, company?.name])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      setMessages(raw ? (JSON.parse(raw) as ChatMessage[]) : [])
    } catch {
      setMessages([])
    }
  }, [storageKey])

  const cmsDocs = useMemo(() => {
    if (!agent) return []
    return pagesFor({ entityType: "company", entityId: agent.businessId }).map((page) => ({
      id: page.id,
      title: page.title,
      body: page.body,
      status: page.status,
    }))
  }, [agent, pagesFor])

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

  const send = async () => {
    if (!agent || !draft.trim()) return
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
          context: {
            company: company ? { id: company.id, name: company.name, description: company.description } : undefined,
            cmsNotes: cmsDocs,
          },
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
    if (!agent || !pending) return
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

  if (!agent) {
    return (
      <div className="space-y-3">
        <p>Agent not found.</p>
        <Link href="/agents" className="underline">
          Back to agents
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{agent.name}</h1>
          <p className="text-muted-foreground">
            {agent.role}
            {company ? ` · ${company.name}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/agents/setup">Backend setup</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/agents">All agents</Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="studio">PAL studio</TabsTrigger>
        </TabsList>
        <TabsContent value="chat" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <Card>
            <CardHeader>
              <CardTitle>Conversation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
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
              <div className="min-h-[18rem] space-y-2 rounded-md border p-3">
                {messages.length === 0 && <p className="text-sm text-muted-foreground">Ask this agent to work in the workspace.</p>}
                {messages.map((message, index) => (
                  <div key={index} className={message.role === "user" ? "text-right" : ""}>
                    <p className="inline-block max-w-[90%] whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm">{message.content}</p>
                  </div>
                ))}
              </div>
              {tools.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {tools.map((name, index) => (
                    <span key={`${name}-${index}`} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-900">
                      {name}
                    </span>
                  ))}
                </div>
              )}
              {pending && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
                  <p className="font-medium">Approval needed: {pending.toolCall.name}</p>
                  <pre className="mt-2 overflow-x-auto text-xs">{JSON.stringify(pending.toolCall.arguments, null, 2)}</pre>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => void decide("approve")} disabled={busy}>
                      Approve & Execute
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void decide("reject")} disabled={busy}>
                      Reject
                    </Button>
                  </div>
                </div>
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} placeholder="Ask the agent..." />
                <Button onClick={() => void send()} disabled={busy || !draft.trim()}>
                  Send
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>PAL execution trace</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {trace.length === 0 && <p className="text-sm text-muted-foreground">Step 0 appears when a run starts.</p>}
              {trace.map((item, index) => (
                <details key={index} className="rounded-md border p-2 text-xs" open={index === 0}>
                  <summary className="cursor-pointer font-medium">{item.title}</summary>
                  <pre className="mt-2 whitespace-pre-wrap">{item.content}</pre>
                </details>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="studio" className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label>Model</Label>
            <Select value={model} onValueChange={setModel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREE_MODELS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-yaml">agent.yaml</Label>
            <Textarea id="agent-yaml" rows={18} value={yaml} onChange={(event) => setYaml(event.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                try {
                  parseManifestYaml(yaml)
                  updateAgent(agent.id, { palYaml: yaml, model })
                } catch (problem) {
                  setError(problem instanceof Error ? problem.message : "That YAML could not be read.")
                }
              }}
            >
              Save manifest
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const blob = new Blob([yaml], { type: "text/yaml" })
                const url = URL.createObjectURL(blob)
                const link = document.createElement("a")
                link.href = url
                link.download = `${agent.name.replace(/\s+/g, "-").toLowerCase()}-agent.yaml`
                link.click()
                URL.revokeObjectURL(url)
              }}
            >
              Export agent.yaml
            </Button>
            <label className="inline-flex items-center">
              <span className="sr-only">Import agent.yaml</span>
              <Input
                type="file"
                accept=".yaml,.yml,text/yaml"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""
                  if (!file) return
                  setYaml(await file.text())
                }}
              />
            </label>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
