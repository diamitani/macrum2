"use client"

import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"
import { NAV_MODULES, moduleForPath } from "@/lib/workspace-prefs"

/** Direct URLs still work. This banner offers to put a hidden module back in the sidebar. */
export function HiddenModuleBanner() {
  const pathname = usePathname()
  const { moduleVisible, showModule, ready } = useWorkspacePrefs()
  const id = moduleForPath(pathname)
  if (!ready || !id || moduleVisible(id)) return null
  const label = NAV_MODULES.find((item) => item.id === id)?.label ?? "This module"
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      <p>
        {label} is hidden from the sidebar. The page still works.
      </p>
      <Button size="sm" variant="outline" onClick={() => showModule(id)}>
        Show in sidebar
      </Button>
    </div>
  )
}
