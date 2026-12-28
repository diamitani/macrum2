"use client"

import { useState } from "react"
import { FollowupDialog } from "@/components/ai/followup-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ACTIVITY_TYPES, newActivity, type ActivityType, type CrmActivity } from "@/lib/crm"

export function CrmActivityPanel({
  name,
  activities,
  onAdd,
  followupType = "contact",
}: {
  name: string
  activities: CrmActivity[]
  onAdd: (activity: CrmActivity) => void
  followupType?: "contact" | "deal"
}) {
  const [type, setType] = useState<ActivityType>("note")
  const [text, setText] = useState("")
  const [dueAt, setDueAt] = useState("")

  const save = () => {
    if (!text.trim()) return
    onAdd(newActivity(type, text, dueAt || undefined))
    setText("")
    setDueAt("")
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Activity</h3>
        <FollowupDialog recordType={followupType} name={name} context={activities.map((item) => item.text).join("\n")} />
      </div>
      <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={type} onValueChange={(value) => setType(value as ActivityType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACTIVITY_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="crm-activity-text">What happened</Label>
          <Textarea id="crm-activity-text" rows={2} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="crm-activity-due">Next step date</Label>
          <Input id="crm-activity-due" type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
        </div>
        <div className="flex items-end">
          <Button type="button" onClick={save} disabled={!text.trim()}>
            Log activity
          </Button>
        </div>
      </div>
      {activities.length === 0 ? (
        <p className="text-sm text-muted-foreground">No calls, emails, meetings, or notes yet.</p>
      ) : (
        <ol className="space-y-2">
          {[...activities]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((item) => (
              <li key={item.id} className="rounded-md border p-3 text-sm">
                <p className="font-medium capitalize">{item.type}</p>
                <p className="whitespace-pre-wrap">{item.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString()}
                  {item.dueAt ? ` · next step ${item.dueAt}` : ""}
                </p>
              </li>
            ))}
        </ol>
      )}
    </div>
  )
}
