"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/api-fetch"
import {
  COMPOSIO_BYOK_KEY,
  OPENROUTER_BYOK_KEY,
  byokHeaders,
  readByok,
  writeByok,
} from "@/lib/agent-byok"

const TOOLKITS = ["gmail", "hubspot", "slack", "googlecalendar", "notion", "github"]

export default function AgentSetupPage() {
  const [health, setHealth] = useState<Record<string, unknown> | null>(null)
  const [composio, setComposio] = useState<Record<string, unknown> | null>(null)
  const [openrouterKey, setOpenrouterKey] = useState("")
  const [composioKeyValue, setComposioKeyValue] = useState("")

  const refresh = useCallback(async () => {
    const headers = byokHeaders()
    const [healthRes, composioRes] = await Promise.all([
      apiFetch("/api/agents/health", { headers }),
      apiFetch("/api/composio/status", { headers }),
    ])
    setHealth(await healthRes.json())
    setComposio(await composioRes.json())
  }, [])

  useEffect(() => {
    setOpenrouterKey(readByok(OPENROUTER_BYOK_KEY))
    setComposioKeyValue(readByok(COMPOSIO_BYOK_KEY))
    void refresh()
  }, [refresh])

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Agent backend setup</h1>
        <p className="text-muted-foreground">OpenRouter and Composio keys stay on the server, or in this browser only.</p>
        <Link href="/agents" className="text-sm underline">
          Back to agents
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Live health</CardTitle>
          <CardDescription>No key values are shown.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>OpenRouter: {String(health?.openrouter ?? "checking")}</p>
          <p>Composio: {String(health?.composio ?? composio?.source ?? "checking")}</p>
          <p>Default model: {String(health?.defaultModel ?? "openrouter/free")}</p>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            Recheck
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Server environment</CardTitle>
          <CardDescription>Add these in `.env.local` or Vercel. Never commit values.</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{`OPENROUTER_API_KEY=
COMPOSIO_API_KEY=
OPENROUTER_DEFAULT_MODEL=openrouter/free
COMPOSIO_ENTITY_ID=`}</pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Browser-only keys</CardTitle>
          <CardDescription>Stored in localStorage and sent only as HTTPS headers for this browser.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="or-key">OpenRouter key</Label>
            <Input id="or-key" type="password" value={openrouterKey} onChange={(event) => setOpenrouterKey(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cmp-key">Composio key</Label>
            <Input id="cmp-key" type="password" value={composioKeyValue} onChange={(event) => setComposioKeyValue(event.target.value)} />
          </div>
          <Button
            onClick={() => {
              writeByok(OPENROUTER_BYOK_KEY, openrouterKey)
              writeByok(COMPOSIO_BYOK_KEY, composioKeyValue)
              void refresh()
            }}
          >
            Save in this browser
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connect Composio toolkits</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {TOOLKITS.map((toolkit) => (
            <Button
              key={toolkit}
              variant="outline"
              onClick={async () => {
                const res = await apiFetch("/api/composio/connect", {
                  method: "POST",
                  headers: { "Content-Type": "application/json", ...byokHeaders() },
                  body: JSON.stringify({ toolkit }),
                })
                const data = await res.json()
                if (data.url) window.open(data.url, "_blank", "noopener,noreferrer")
                else alert(data.error || "Could not start the connection.")
              }}
            >
              Connect {toolkit}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
