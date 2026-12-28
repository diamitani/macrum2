"use client"

import { useEffect } from "react"
import { ClaudeAccess } from "@/components/settings/claude-access"
import { DataBackup } from "@/components/settings/data-backup"
import { TwentyIntegration } from "@/components/settings/twenty-integration"
import { useAuth } from "@/context/auth-context"
import { useFeatures } from "@/context/features-context"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"
import { Button } from "@/components/ui/button"

export default function SettingsPage() {
  const { user } = useAuth()
  const { twenty } = useFeatures()
  const { setCustomizeOpen } = useWorkspacePrefs()
  useEffect(() => {
    const id = window.location.hash.replace("#", "")
    if (!id) return
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [])
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Signed in as {user?.email}</p>
        <Button className="mt-3" variant="outline" size="sm" onClick={() => setCustomizeOpen(true)}>
          Customize workspace
        </Button>
      </div>
      <ClaudeAccess />
      <DataBackup />
      {twenty && <TwentyIntegration />}
    </div>
  )
}
