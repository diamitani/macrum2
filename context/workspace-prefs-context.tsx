"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  DEFAULT_PREFS,
  moveId,
  readPrefs,
  writePrefs,
  type CommandWidgetId,
  type DashboardWidgetId,
  type NavModuleId,
  type WorkspacePrefs,
} from "@/lib/workspace-prefs"

interface WorkspacePrefsType {
  prefs: WorkspacePrefs
  ready: boolean
  customizeOpen: boolean
  setCustomizeOpen: (open: boolean) => void
  moduleVisible: (id: NavModuleId) => boolean
  dashboardVisible: (id: DashboardWidgetId) => boolean
  commandVisible: (id: CommandWidgetId) => boolean
  toggleModule: (id: NavModuleId) => void
  toggleDashboard: (id: DashboardWidgetId) => void
  toggleCommand: (id: CommandWidgetId) => void
  moveDashboard: (id: DashboardWidgetId, direction: -1 | 1) => void
  moveCommand: (id: CommandWidgetId, direction: -1 | 1) => void
  showModule: (id: NavModuleId) => void
  reset: () => void
}

const WorkspacePrefsContext = createContext<WorkspacePrefsType | undefined>(undefined)

export function WorkspacePrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<WorkspacePrefs>(DEFAULT_PREFS)
  const [ready, setReady] = useState(false)
  const [customizeOpen, setCustomizeOpen] = useState(false)

  useEffect(() => {
    setPrefs(readPrefs())
    setReady(true)
  }, [])

  const save = useCallback((next: WorkspacePrefs) => {
    setPrefs(next)
    writePrefs(next)
  }, [])

  const value = useMemo<WorkspacePrefsType>(
    () => ({
      prefs,
      ready,
      customizeOpen,
      setCustomizeOpen,
      moduleVisible: (id) => id === "settings" || !prefs.hiddenModules.includes(id),
      dashboardVisible: (id) => !prefs.hiddenDashboard.includes(id),
      commandVisible: (id) => !prefs.hiddenCommand.includes(id),
      toggleModule: (id) => {
        if (id === "settings") return
        const hidden = prefs.hiddenModules.includes(id)
          ? prefs.hiddenModules.filter((item) => item !== id)
          : [...prefs.hiddenModules, id]
        save({ ...prefs, hiddenModules: hidden })
      },
      toggleDashboard: (id) => {
        const hidden = prefs.hiddenDashboard.includes(id)
          ? prefs.hiddenDashboard.filter((item) => item !== id)
          : [...prefs.hiddenDashboard, id]
        save({ ...prefs, hiddenDashboard: hidden })
      },
      toggleCommand: (id) => {
        const hidden = prefs.hiddenCommand.includes(id)
          ? prefs.hiddenCommand.filter((item) => item !== id)
          : [...prefs.hiddenCommand, id]
        save({ ...prefs, hiddenCommand: hidden })
      },
      moveDashboard: (id, direction) => save({ ...prefs, dashboardOrder: moveId(prefs.dashboardOrder, id, direction) }),
      moveCommand: (id, direction) => save({ ...prefs, commandOrder: moveId(prefs.commandOrder, id, direction) }),
      showModule: (id) => save({ ...prefs, hiddenModules: prefs.hiddenModules.filter((item) => item !== id) }),
      reset: () => save(DEFAULT_PREFS),
    }),
    [customizeOpen, prefs, ready, save],
  )

  return <WorkspacePrefsContext.Provider value={value}>{children}</WorkspacePrefsContext.Provider>
}

export function useWorkspacePrefs() {
  const context = useContext(WorkspacePrefsContext)
  if (!context) throw new Error("useWorkspacePrefs must be used within a WorkspacePrefsProvider")
  return context
}
