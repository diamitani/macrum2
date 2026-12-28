"use client"

import type React from "react"
import { ThemeProvider } from "@/components/theme-provider"
import { AuthProvider } from "@/context/auth-context"
import { CloudProvider } from "@/context/cloud-context"
import { FeaturesProvider } from "@/context/features-context"
import { BusinessProvider } from "@/context/business-context"
import { ProjectProvider } from "@/context/project-context"
import { ClientProvider } from "@/context/client-context"
import { TaskProvider } from "@/context/task-context"
import { DealProvider } from "@/context/deal-context"
import { AgentProvider } from "@/context/agent-context"
import { PlannerProvider } from "@/context/planner-context"
import { EntityWorkspaceProvider } from "@/context/entity-workspace-context"
import { WorkspacePrefsProvider } from "@/context/workspace-prefs-context"
import { Toaster } from "@/components/ui/toaster"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <AuthProvider>
        <CloudProvider>
          <FeaturesProvider>
            <BusinessProvider>
              <ProjectProvider>
                <ClientProvider>
                  <TaskProvider>
                    <DealProvider>
                      <AgentProvider>
                        <PlannerProvider>
                          <EntityWorkspaceProvider>
                            <WorkspacePrefsProvider>{children}</WorkspacePrefsProvider>
                          </EntityWorkspaceProvider>
                        </PlannerProvider>
                      </AgentProvider>
                    </DealProvider>
                  </TaskProvider>
                </ClientProvider>
              </ProjectProvider>
            </BusinessProvider>
          </FeaturesProvider>
        </CloudProvider>
      </AuthProvider>
      <Toaster />
    </ThemeProvider>
  )
}
