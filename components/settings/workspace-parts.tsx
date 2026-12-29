"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { PARTS, usePrefs } from "@/context/prefs-context"

export function WorkspaceParts() {
  const { shows, setShown } = usePrefs()
  return (
    <Card id="parts" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>What you use</CardTitle>
        <CardDescription>
          Switch off what you do not need. It leaves the menu and the dashboard. Nothing is deleted, and it comes back as it
          was.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {PARTS.map((part) => (
            <li key={part.key} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={`part-${part.key}`} className="cursor-pointer">
                <span className="block text-sm font-medium">{part.label}</span>
                <span className="block text-sm text-muted-foreground">{part.hint}</span>
              </label>
              <Switch id={`part-${part.key}`} checked={shows(part.key)} onCheckedChange={(on) => setShown(part.key, on)} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
