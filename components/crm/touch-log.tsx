"use client"

import { useState } from "react"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { TOUCH_KINDS, type TouchKind } from "@/lib/crm"
import { generateId } from "@/lib/utils"
import type { Touch } from "@/types"

interface TouchLogProps {
  touches: Touch[]
  followUp?: string
  onLog: (touch: Touch) => void
  onFollowUp: (day: string | undefined) => void
}

/** What happened, and when to get back to them. */
export function TouchLog({ touches, followUp, onLog, onFollowUp }: TouchLogProps) {
  const [kind, setKind] = useState<TouchKind>("note")
  const [text, setText] = useState("")

  return (
    <section aria-labelledby="history" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="history" className="text-lg font-semibold">
          History
        </h2>
        <div className="flex items-center gap-2">
          <Label htmlFor="follow-up">Follow up on</Label>
          <Input id="follow-up" type="date" className="h-9 w-40" value={followUp ?? ""} onChange={(e) => onFollowUp(e.target.value || undefined)} />
          {followUp && (
            <Button variant="ghost" size="sm" onClick={() => onFollowUp(undefined)}>
              Done
            </Button>
          )}
        </div>
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          onLog({ id: generateId(), kind, text: text.trim().slice(0, 4000), createdAt: new Date().toISOString() })
          setText("")
        }}
      >
        <Textarea aria-label="What happened" placeholder="What happened?" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex gap-2">
          <select
            aria-label="Kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as TouchKind)}
            className="h-9 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {Object.entries(TOUCH_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" className="h-9" disabled={!text.trim()}>
            Save to history
          </Button>
        </div>
      </form>
      {touches.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing logged yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {[...touches]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((touch) => (
              <li key={touch.id} className="p-3">
                <p className="whitespace-pre-wrap text-sm">{touch.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {TOUCH_KINDS[touch.kind ?? "note"]}, {format(new Date(touch.createdAt), "MMM d, h:mm a")}
                </p>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}
