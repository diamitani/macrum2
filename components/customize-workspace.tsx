"use client"

import { ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"
import {
  COMMAND_WIDGETS,
  DASHBOARD_WIDGETS,
  NAV_MODULES,
  type CommandWidgetId,
  type DashboardWidgetId,
} from "@/lib/workspace-prefs"

export function CustomizeWorkspace() {
  const {
    customizeOpen,
    setCustomizeOpen,
    prefs,
    moduleVisible,
    dashboardVisible,
    commandVisible,
    toggleModule,
    toggleDashboard,
    toggleCommand,
    moveDashboard,
    moveCommand,
    reset,
  } = useWorkspacePrefs()

  return (
    <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Customize workspace</DialogTitle>
          <DialogDescription>
            Hide modules you do not use, and show, hide, or reorder dashboard blocks. Direct links still open.
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Sidebar modules</h3>
          <ul className="divide-y rounded-lg border">
            {NAV_MODULES.filter((item) => item.id !== "settings").map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{item.label}</span>
                <Switch
                  checked={moduleVisible(item.id)}
                  onCheckedChange={() => toggleModule(item.id)}
                  aria-label={`Show ${item.label} in the sidebar`}
                />
              </li>
            ))}
          </ul>
        </section>

        <WidgetList
          title="Dashboard blocks"
          order={prefs.dashboardOrder}
          labels={Object.fromEntries(DASHBOARD_WIDGETS.map((item) => [item.id, item.label]))}
          visible={dashboardVisible}
          onToggle={toggleDashboard}
          onMove={moveDashboard}
        />

        <WidgetList
          title="Command Center blocks"
          order={prefs.commandOrder}
          labels={Object.fromEntries(COMMAND_WIDGETS.map((item) => [item.id, item.label]))}
          visible={commandVisible}
          onToggle={toggleCommand}
          onMove={moveCommand}
        />

        <DialogFooter>
          <Button variant="outline" onClick={reset}>
            Reset to defaults
          </Button>
          <Button onClick={() => setCustomizeOpen(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function WidgetList<T extends DashboardWidgetId | CommandWidgetId>({
  title,
  order,
  labels,
  visible,
  onToggle,
  onMove,
}: {
  title: string
  order: T[]
  labels: Record<string, string>
  visible: (id: T) => boolean
  onToggle: (id: T) => void
  onMove: (id: T, direction: -1 | 1) => void
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="divide-y rounded-lg border">
        {order.map((id, index) => (
          <li key={id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <span className="min-w-0 flex-1">{labels[id]}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={index === 0} onClick={() => onMove(id, -1)} aria-label={`Move ${labels[id]} up`}>
              <ChevronUp className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={index === order.length - 1}
              onClick={() => onMove(id, 1)}
              aria-label={`Move ${labels[id]} down`}
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
            <Switch checked={visible(id)} onCheckedChange={() => onToggle(id)} aria-label={`Show ${labels[id]}`} />
          </li>
        ))}
      </ul>
    </section>
  )
}
