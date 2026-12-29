"use client"

import { usePrefs } from "@/context/prefs-context"

export function DashboardHeader() {
  const { shows } = usePrefs()
  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground">
        {shows("portfolio") && shows("client") ? "What you own on one side, who you work for on the other" : "What needs you today"}
      </p>
    </div>
  )
}
