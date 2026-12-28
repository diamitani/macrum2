"use client"

import { Button } from "@/components/ui/button"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"

export function DashboardHeader() {
  const { setCustomizeOpen } = useWorkspacePrefs()
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">What you own on one side, who you work for on the other</p>
      </div>
      <Button variant="outline" size="sm" onClick={() => setCustomizeOpen(true)}>
        Customize workspace
      </Button>
    </div>
  )
}
