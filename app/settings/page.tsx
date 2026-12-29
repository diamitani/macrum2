"use client"

import { ClaudeAccess } from "@/components/settings/claude-access"
import { DataBackup } from "@/components/settings/data-backup"
import { TwentyIntegration } from "@/components/settings/twenty-integration"
import { WorkspaceParts } from "@/components/settings/workspace-parts"
import { useAuth } from "@/context/auth-context"
import { useFeatures } from "@/context/features-context"

export default function SettingsPage() {
  const { user } = useAuth()
  const { twenty } = useFeatures()
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Signed in as {user?.email}</p>
      </div>
      <WorkspaceParts />
      <ClaudeAccess />
      <DataBackup />
      {twenty && <TwentyIntegration />}
    </div>
  )
}
