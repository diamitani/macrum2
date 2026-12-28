"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Logo, LogoMark } from "@/components/logo"
import { cn } from "@/lib/utils"
import { displayName, useAuth } from "@/context/auth-context"
import { useAgents } from "@/context/agent-context"
import { useCloud } from "@/context/cloud-context"
import { useFeatures } from "@/context/features-context"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"
import type { NavModuleId } from "@/lib/workspace-prefs"
import { supabase } from "@/lib/supabase"
import { WorkspaceTree } from "@/components/workspace-tree"
import { SIDES, newCompanyHref, type Side } from "@/lib/sides"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { CommandMode } from "@/components/command-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Briefcase,
  Building2,
  Layers,
  FolderOpen,
  Users,
  Calendar,
  Bot,
  Settings,
  CheckSquare,
  Handshake,
  Network,
  BookOpen,
  LayoutDashboard,
  Contact,
  Landmark,
  Megaphone,
  Boxes,
  Wallet,
  Wrench,
  LogOut,
  Plus,
  Search,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

interface NavigationItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  moduleId: NavModuleId
}

interface NavigationSection {
  /** Heading shown above the links. The first section has none. */
  title?: string
  /** Colored marker that tells the two sides apart. */
  accent?: string
  /** Lists this side's companies and projects when the sidebar is wide. */
  side?: Side
  items: NavigationItem[]
}

const sections: NavigationSection[] = [
  {
    title: "Departments",
    items: [
      { name: "Executive", href: "/", icon: Landmark, moduleId: "dashboard" },
      { name: "Sales", href: "/departments/sales", icon: Handshake, moduleId: "sales" },
      { name: "Marketing", href: "/departments/marketing", icon: Megaphone, moduleId: "marketing" },
      { name: "Product", href: "/departments/product", icon: Boxes, moduleId: "product" },
      { name: "Finance", href: "/departments/finance", icon: Wallet, moduleId: "finance" },
      { name: "Operations", href: "/departments/operations", icon: Wrench, moduleId: "operations" },
    ],
  },
  {
    title: "Agents",
    items: [
      { name: "Agent roster", href: "/agents", icon: Bot, moduleId: "agents" },
      { name: "Command Center", href: "/command-center", icon: LayoutDashboard, moduleId: "command-center" },
    ],
  },
  {
    title: SIDES.portfolio.label,
    accent: SIDES.portfolio.accent,
    side: "portfolio",
    items: [
      { name: "All companies", href: SIDES.portfolio.listHref, icon: Building2, moduleId: "portfolio" },
      { name: "Portfolio projects", href: SIDES.portfolio.projectsHref, icon: FolderOpen, moduleId: "portfolio-projects" },
    ],
  },
  {
    title: SIDES.client.label,
    accent: SIDES.client.accent,
    side: "client",
    items: [
      { name: "All clients", href: SIDES.client.listHref, icon: Briefcase, moduleId: "clients" },
      { name: "Client projects", href: SIDES.client.projectsHref, icon: FolderOpen, moduleId: "client-projects" },
      { name: "Deals", href: "/deals", icon: Handshake, moduleId: "deals" },
      { name: "CRM", href: "/crm", icon: Contact, moduleId: "crm" },
    ],
  },
  {
    title: "Everything",
    items: [
      { name: "All projects", href: "/projects", icon: Layers, moduleId: "projects" },
      { name: "Tasks", href: "/tasks", icon: CheckSquare, moduleId: "tasks" },
      { name: "Calendar", href: "/calendar", icon: Calendar, moduleId: "calendar" },
      { name: "People", href: "/contacts", icon: Users, moduleId: "contacts" },
      { name: "Notebook", href: "/notebook", icon: BookOpen, moduleId: "notebook" },
      { name: "Twenty", href: "/twenty", icon: Network, moduleId: "twenty" },
      { name: "Settings", href: "/settings", icon: Settings, moduleId: "settings" },
    ],
  },
]

interface SidebarProps {
  /** Desktop icon-only mode. Ignored styling is full-width. */
  collapsed?: boolean
  /** Called when the collapse toggle is pressed (desktop). */
  onToggleCollapse?: () => void
  /** Called when a nav link is pressed (used to close the mobile drawer). */
  onNavigate?: () => void
  /** Opens search or quick add. Without it, those buttons are hidden. */
  onCommand?: (mode: CommandMode) => void
}

export function Sidebar({ collapsed = false, onToggleCollapse, onNavigate, onCommand }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  const { user } = useAuth()
  const { flush, saveState } = useCloud()
  const { waiting } = useAgents()
  const { twenty } = useFeatures()
  const { moduleVisible, setCustomizeOpen } = useWorkspacePrefs()
  const name = displayName(user)

  const handleSignOut = async () => {
    if (!(await flush()) && !window.confirm("Some changes are not saved yet. Sign out and lose them?")) return
    // This device only; other devices stay signed in.
    await supabase().auth.signOut({ scope: "local" })
    router.push("/auth/signin")
  }

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r bg-[hsl(40_20%_97%)] transition-[width] duration-200 dark:bg-gray-900",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className={cn("flex h-16 items-center", collapsed ? "justify-center px-2" : "px-4")}>
        {collapsed ? <LogoMark /> : <Logo />}
        {!collapsed && onToggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-8 w-8"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        )}
      </div>
      {collapsed && onToggleCollapse && (
        <div className="flex justify-center pb-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      )}
      {onCommand && (
        <div className={cn("flex gap-2 pb-1", collapsed ? "flex-col items-center px-2" : "px-4")}>
          <Button
            variant="outline"
            size={collapsed ? "icon" : "sm"}
            className={cn(!collapsed && "flex-1 justify-start text-muted-foreground")}
            onClick={() => onCommand("search")}
            aria-label="Search"
            title="Search (Ctrl or Cmd + K)"
          >
            <Search className={cn("h-4 w-4", !collapsed && "mr-2")} />
            {!collapsed && "Search"}
          </Button>
          <Button
            size={collapsed ? "icon" : "sm"}
            onClick={() => onCommand("task")}
            aria-label="Add task"
            title="Add task"
          >
            <Plus className={cn("h-4 w-4", !collapsed && "mr-1")} />
            {!collapsed && "Task"}
          </Button>
        </div>
      )}
      <ScrollArea className="flex-1 px-3">
        <nav className="space-y-5 py-4">
          {sections.map((section) => (
            <div key={section.title ?? "home"} role="group" aria-label={section.title}>
              {section.title &&
                (collapsed ? (
                  <div className={cn("mx-auto mb-2 h-1 w-6 rounded", section.accent ?? "bg-border")} />
                ) : (
                  <div className="mb-1 flex items-center gap-2 pl-4 pr-1 text-xs font-semibold text-muted-foreground">
                    {section.accent && <span className={cn("h-2 w-2 rounded-full", section.accent)} />}
                    {section.title}
                    {section.side && (
                      <Link
                        href={newCompanyHref(section.side)}
                        onClick={onNavigate}
                        aria-label={`Add a ${SIDES[section.side].singular}`}
                        title={`Add a ${SIDES[section.side].singular}`}
                        className="ml-auto flex h-6 w-6 items-center justify-center rounded hover:bg-gray-200 hover:text-foreground dark:hover:bg-gray-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                ))}
              {section.side && !collapsed && moduleVisible(section.side === "portfolio" ? "portfolio" : "clients") && (
                <WorkspaceTree side={section.side} onNavigate={onNavigate} />
              )}
              {section.items.filter((item) => (item.href !== "/twenty" || twenty) && moduleVisible(item.moduleId)).map((item) => {
                const isActive = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`)
                return (
                  <Button
                    key={item.href}
                    asChild
                    variant={isActive ? "secondary" : "ghost"}
                    className={cn(
                      "w-full",
                      collapsed ? "justify-center px-0" : "h-8 justify-start px-3",
                      isActive && "bg-gray-200 dark:bg-gray-800",
                    )}
                  >
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? item.name : undefined}
                      aria-label={item.name}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <item.icon className={cn("h-4 w-4", !collapsed && "mr-2")} />
                      {!collapsed && item.name}
                      {(item.href === "/agents" || item.href === "/") && waiting.length > 0 && !collapsed && (
                        <span className="ml-auto rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">
                          {waiting.length}
                          <span className="sr-only"> waiting for approval</span>
                        </span>
                      )}
                    </Link>
                  </Button>
                )
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>
      <div className={cn("mt-auto space-y-3 border-t", collapsed ? "p-2" : "p-4")}>
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback>{(name || user?.email || "M").charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{name || "Signed in"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              <p className={cn("text-xs", saveState === "error" ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
                {{ saved: "All changes saved", saving: "Saving...", error: "Not saved yet, retrying" }[saveState]}
              </p>
            </div>
          )}
        </div>
        <Button
          variant="ghost"
          className={cn("w-full", collapsed ? "justify-center px-0" : "justify-start")}
          onClick={() => setCustomizeOpen(true)}
          title={collapsed ? "Customize workspace" : undefined}
          aria-label="Customize workspace"
        >
          <Settings className={cn("h-4 w-4", !collapsed && "mr-2")} />
          {!collapsed && "Customize workspace"}
        </Button>
        <Button
          variant="ghost"
          className={cn(
            "w-full text-red-600 hover:bg-red-50 hover:text-red-700",
            collapsed ? "justify-center px-0" : "justify-start",
          )}
          onClick={handleSignOut}
          title={collapsed ? "Sign Out" : undefined}
          aria-label="Sign Out"
        >
          <LogOut className={cn("h-4 w-4", !collapsed && "mr-2")} />
          {!collapsed && "Sign Out"}
        </Button>
      </div>
    </div>
  )
}
