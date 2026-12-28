"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { AgentChatPanel } from "@/components/agents/agent-chat-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAgents } from "@/context/agent-context"
import { useBusinesses } from "@/context/business-context"
import { defaultManifest, FREE_MODELS, manifestToYaml, parseManifestYaml } from "@/lib/pal/schema"

export default function AgentChatPage() {
  const params = useParams()
  const id = params.id as string
  const { agents, updateAgent } = useAgents()
  const { getBusiness } = useBusinesses()
  const agent = agents.find((item) => item.id === id)
  const company = agent ? getBusiness(agent.businessId) : undefined
  const [yaml, setYaml] = useState("")
  const [model, setModel] = useState("openrouter/free")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!agent) return
    const manifest = defaultManifest({
      name: agent.name,
      role: agent.role,
      instructions: agent.instructions,
      company: company?.name,
    })
    setYaml(agent.palYaml || manifestToYaml(manifest))
    setModel(agent.model || "openrouter/free")
  }, [agent, company?.name])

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
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-4xl tracking-tight">{agent.name}</h1>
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
        <TabsContent value="chat" className="mt-4">
          <AgentChatPanel agent={agent} />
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
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                try {
                  parseManifestYaml(yaml)
                  updateAgent(agent.id, { palYaml: yaml, model })
                  setError(null)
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
