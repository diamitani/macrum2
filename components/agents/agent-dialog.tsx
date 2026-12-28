"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { useAgents } from "@/context/agent-context"
import { AUTONOMY, ROLE_NAMES, roleInstructions, trackRecord, type Agent, type Autonomy } from "@/lib/agents"

interface AgentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: { id: string; name: string }
  /** Edit this agent instead of adding one. */
  agent?: Agent
}

export function AgentDialog({ open, onOpenChange, company, agent }: AgentDialogProps) {
  const { addAgent, updateAgent, deleteAgent, work } = useAgents()
  const start = () => ({
    name: agent?.name ?? "",
    role: agent?.role ?? "",
    instructions: agent?.instructions ?? "",
    autonomy: agent?.autonomy ?? ("ask" as Autonomy),
  })
  const [form, setForm] = useState(start)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(start())
    setConfirmDelete(false)
    // Start fresh each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const record = agent && trackRecord(agent.id, work)
  const save = (event: React.FormEvent) => {
    event.preventDefault()
    const role = form.role.trim()
    const values = {
      name: form.name.trim() || role,
      role,
      instructions: form.instructions.trim(),
      autonomy: form.autonomy,
    }
    if (agent) updateAgent(agent.id, values)
    else addAgent({ ...values, businessId: company.id, status: "active" })
    toast({ title: agent ? "Agent updated" : `${values.name} joined ${company.name}` })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={save} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{agent ? `Edit ${agent.name}` : `Add an agent to ${company.name}`}</DialogTitle>
            <DialogDescription>Write it like a job description. The agent reads this before every task.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="agent-role">Role</Label>
              <Input
                id="agent-role"
                list="agent-roles"
                required
                maxLength={60}
                placeholder="Marketing"
                value={form.role}
                onChange={(e) => {
                  const role = e.target.value
                  setForm((f) => ({
                    ...f,
                    role,
                    // Fill in the standard job for a known role, unless you already wrote your own.
                    instructions:
                      !f.instructions || f.instructions === roleInstructions(f.role)
                        ? roleInstructions(role)
                        : f.instructions,
                  }))
                }}
              />
              <datalist id="agent-roles">
                {ROLE_NAMES.map((role) => (
                  <option key={role} value={role} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="agent-name">Name (optional)</Label>
              <Input
                id="agent-name"
                maxLength={60}
                placeholder={form.role || "Same as the role"}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-instructions">Job and instructions</Label>
            <Textarea
              id="agent-instructions"
              rows={5}
              maxLength={6000}
              placeholder="What it is responsible for, the tone you like, what it must never do"
              value={form.instructions}
              onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
            />
          </div>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">How much can it do alone?</legend>
            <RadioGroup
              value={form.autonomy}
              onValueChange={(autonomy) => setForm((f) => ({ ...f, autonomy: autonomy as Autonomy }))}
            >
              {(Object.keys(AUTONOMY) as Autonomy[]).map((key) => (
                <Label key={key} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal">
                  <RadioGroupItem value={key} className="mt-0.5" />
                  <span>
                    <span className="font-medium">{AUTONOMY[key].label}</span>
                    <span className="mt-1 block text-sm leading-normal text-muted-foreground">
                      {AUTONOMY[key].description}
                    </span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            {record && record.approved + record.returned > 0 && (
              <p className="text-sm text-muted-foreground">
                So far you approved {record.approved} and sent back {record.returned}.
              </p>
            )}
          </fieldset>
          <DialogFooter className="gap-2 sm:justify-between">
            {agent ? (
              confirmDelete ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    deleteAgent(agent.id)
                    onOpenChange(false)
                  }}
                >
                  Remove and take back its tasks
                </Button>
              ) : (
                <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>
                  Remove agent
                </Button>
              )
            ) : (
              <span />
            )}
            <Button type="submit">{agent ? "Save changes" : "Add agent"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
