"use client"

import { useCallback, useEffect, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import { randomToken, sha256Hex } from "@/lib/random-token"
import { supabase } from "@/lib/supabase"

interface Key {
  id: string
  name: string
  key_hint: string
  created_at: string
}
interface LogRow {
  id: number
  action: string
  summary: string
  created_at: string
}
const ACTIONS: Record<string, string> = {
  add_company: "Added a company",
  add_project: "Added a project",
  add_task: "Added a task",
  update_task: "Changed a task",
  submit_work: "Handed in work",
  post_project_update: "Posted an update",
}
const failed = () => toast({ title: "That did not work", description: "Try again.", variant: "destructive" })
const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true })

/** Keys that let Claude work on this account, and what it did with them. */
export function ClaudeAccess() {
  const [keys, setKeys] = useState<Key[]>([])
  const [log, setLog] = useState<LogRow[]>([])
  const [name, setName] = useState("")
  const [created, setCreated] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const load = useCallback(async () => {
    const [keyRows, logRows] = await Promise.all([
      supabase()
        .from("macrum_agent_keys")
        .select("id, name, key_hint, created_at")
        .is("revoked_at", null)
        .order("created_at"),
      supabase()
        .from("macrum_agent_log")
        .select("id, action, summary, created_at")
        .order("created_at", { ascending: false })
        .limit(15),
    ])
    if (keyRows.error || logRows.error) return void failed()
    setKeys(keyRows.data)
    setLog(logRows.data)
  }, [])
  useEffect(() => void load(), [load])

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsBusy(true)
    const key = `mcr_${randomToken()}`
    const { error } = await supabase()
      .from("macrum_agent_keys")
      .insert({ name: name.trim(), key_hash: await sha256Hex(key), key_hint: `...${key.slice(-4)}` })
    setIsBusy(false)
    if (error) return void failed()
    setCreated(key)
    setName("")
    void load()
  }
  const revoke = async (key: Key) => {
    if (!window.confirm(`Turn off "${key.name}"? Claude stops working wherever this key is used.`)) return
    const { error } = await supabase()
      .from("macrum_agent_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", key.id)
    if (error) return void failed()
    void load()
  }

  const command = `claude mcp add --transport http macrum ${typeof window === "undefined" ? "" : window.location.origin}/api/mcp --header "Authorization: Bearer ${created}"`

  return (
    <Card id="claude" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>Claude access</CardTitle>
        <CardDescription>
          Connect Claude Code and it can add projects, create tasks and run your agent team. It cannot delete anything,
          and it cannot see your people, deals, notes or expenses.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {created ? (
          <div className="space-y-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-50">
            <p className="font-medium">Paste this into your terminal. The key is shown only once.</p>
            <pre className="whitespace-pre-wrap break-all rounded-md bg-background p-3 text-xs text-foreground">
              {command}
            </pre>
            <p className="text-sm">
              Then open Claude Code and say: &ldquo;Run my Macrum agent team.&rdquo; Treat the key like a password.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(command)
                  toast({ title: "Command copied" })
                }}
              >
                Copy command
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1 space-y-2">
              <Label htmlFor="key-name">Where will you use it?</Label>
              <Input
                id="key-name"
                required
                maxLength={80}
                placeholder="My laptop"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={isBusy || !name.trim()}>
              Create key
            </Button>
          </form>
        )}
        {keys.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center justify-between gap-4 p-3 text-sm">
                <span>
                  <span className="font-medium">{key.name}</span>{" "}
                  <span className="text-muted-foreground">
                    ends in {key.key_hint.replace(/\./g, "")}, made {ago(key.created_at)}
                  </span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => revoke(key)}>
                  Turn off
                </Button>
              </li>
            ))}
          </ul>
        )}
        {log.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">What Claude did lately</h3>
            <ul className="space-y-1 text-sm">
              {log.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-x-4">
                  <span>
                    {ACTIONS[row.action] ?? row.action}: {row.summary}
                  </span>
                  <span className="text-muted-foreground">{ago(row.created_at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
