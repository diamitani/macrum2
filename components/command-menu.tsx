"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { format } from "date-fns"
import { ArrowRight, Building2, CheckSquare, FolderOpen, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBusinesses } from "@/context/business-context"
import { useProjects } from "@/context/project-context"
import { useTasks } from "@/context/task-context"
import { parseQuickAdd } from "@/lib/quick-add"
import { SIDES, sideOf } from "@/lib/sides"
import { REPEAT_LABELS } from "@/lib/tasks"
import { useWorkspacePrefs } from "@/context/workspace-prefs-context"
import { moduleForPath } from "@/lib/workspace-prefs"

const PAGES = [
  { name: "Executive", href: "/" },
  { name: "Sales", href: "/departments/sales" },
  { name: "Marketing", href: "/departments/marketing" },
  { name: "Product", href: "/departments/product" },
  { name: "Finance", href: "/departments/finance" },
  { name: "Operations", href: "/departments/operations" },
  { name: "Command Center", href: "/command-center" },
  { name: "CRM", href: "/crm" },
  { name: "CRM integrations", href: "/crm/integrations" },
  { name: "Agent team", href: "/agents" },
  { name: "Agent backend setup", href: "/agents/setup" },
  { name: "Portfolio companies", href: "/portfolio" },
  { name: "Portfolio projects", href: "/portfolio/projects" },
  { name: "Client companies", href: "/clients" },
  { name: "Client projects", href: "/clients/projects" },
  { name: "Deals", href: "/deals" },
  { name: "All projects", href: "/projects" },
  { name: "Tasks", href: "/tasks" },
  { name: "People", href: "/contacts" },
  { name: "Calendar", href: "/calendar" },
  { name: "Notebook", href: "/notebook" },
  { name: "New project", href: "/projects/new" },
  { name: "Settings", href: "/settings" },
]

/** Every typed word must appear. Names that start with the text come first. */
function matchWords(_value: string, search: string, keywords: string[] = []): number {
  const query = search.trim().toLowerCase()
  const text = keywords.join(" ").toLowerCase()
  if (!query.split(/\s+/).every((word) => text.includes(word))) return 0
  return text === query ? 1 : text.startsWith(query) ? 0.8 : 0.5
}

export type CommandMode = "search" | "task"

interface CommandMenuProps {
  mode: CommandMode | null
  onModeChange: (mode: CommandMode | null) => void
}

/** Ctrl/Cmd+K: jump to anything, or type a task in one line. */
export function CommandMenu({ mode, onModeChange }: CommandMenuProps) {
  const [text, setText] = useState("")

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        onModeChange(mode ? null : "search")
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [mode, onModeChange])

  useEffect(() => {
    if (!mode) setText("")
  }, [mode])

  const close = () => onModeChange(null)

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className={mode === "task" ? "sm:max-w-[560px]" : "overflow-hidden p-0 sm:max-w-[560px]"}>
        {mode === "task" ? (
          <QuickAdd text={text} onTextChange={setText} onDone={close} />
        ) : (
          <Search text={text} onTextChange={setText} onAddTask={() => onModeChange("task")} onDone={close} />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface PanelProps {
  text: string
  onTextChange: (text: string) => void
  onDone: () => void
}

function Search({ text, onTextChange, onDone, onAddTask }: PanelProps & { onAddTask: () => void }) {
  const router = useRouter()
  const { businesses } = useBusinesses()
  const { projects } = useProjects()
  const { tasks } = useTasks()
  const { moduleVisible } = useWorkspacePrefs()
  const companyName = useMemo(() => new Map(businesses.map((b) => [b.id, b.name])), [businesses])
  const typed = text.trim()

  const go = (href: string) => {
    onDone()
    router.push(href)
  }

  return (
    <>
      <DialogTitle className="sr-only">Search</DialogTitle>
      <DialogDescription className="sr-only">Find a company, project, task or page.</DialogDescription>
      <Command filter={matchWords}>
        <CommandInput placeholder="Search or type a task..." value={text} onValueChange={onTextChange} className="h-12" />
        <CommandList className="max-h-[min(60vh,28rem)]">
          <CommandEmpty>No match.</CommandEmpty>
          {typed && (
            <>
              <CommandGroup heading="Companies">
                {businesses.map((b) => (
                  <CommandItem key={b.id} value={b.id} keywords={[b.name]} onSelect={() => go(`/businesses/${b.id}`)}>
                    <Building2 className="mr-2 h-4 w-4" />
                    <span className="truncate">{b.name}</span>
                    <span className="ml-auto pl-3 text-xs text-muted-foreground">{SIDES[sideOf(b)].label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Projects">
                {projects.map((p) => (
                  <CommandItem key={p.id} value={p.id} keywords={[p.name, companyName.get(p.businessId) ?? ""]} onSelect={() => go(`/projects/${p.id}`)}>
                    <FolderOpen className="mr-2 h-4 w-4" />
                    <span className="truncate">{p.name}</span>
                    <span className="ml-auto pl-3 text-xs text-muted-foreground">{companyName.get(p.businessId)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Open tasks">
                {tasks
                  .filter((t) => t.status !== "completed")
                  .map((t) => (
                    <CommandItem key={t.id} value={t.id} keywords={[t.title]} onSelect={() => go(`/projects/${t.projectId}?task=${t.id}`)}>
                      <CheckSquare className="mr-2 h-4 w-4" />
                      <span className="truncate">{t.title}</span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            </>
          )}
          <CommandGroup heading="Go to">
            {PAGES.filter((page) => {
              const id = moduleForPath(page.href)
              return !id || moduleVisible(id)
            }).map((page) => (
              <CommandItem key={page.href} value={page.href} keywords={[page.name]} onSelect={() => go(page.href)}>
                <ArrowRight className="mr-2 h-4 w-4" />
                {page.name}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Create" forceMount>
            <CommandItem value="add new task" forceMount onSelect={onAddTask}>
              <Plus className="mr-2 h-4 w-4 shrink-0" />
              <span className="truncate">{typed ? `Add task: ${typed}` : "Add a task"}</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </>
  )
}

function QuickAdd({ text, onTextChange, onDone }: PanelProps) {
  const pathname = usePathname()
  const { businesses } = useBusinesses()
  const { projects } = useProjects()
  const { addTask } = useTasks()
  // On a project's page, that project is the default.
  const [picked, setPicked] = useState(() => {
    const id = pathname.match(/^\/projects\/([^/]+)$/)?.[1]
    return projects.some((p) => p.id === id) ? id! : ""
  })
  const task = parseQuickAdd(text, projects)
  const projectId = task.projectId ?? picked
  const ready = task.title !== "" && projectId !== ""

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready) return
    await addTask({ ...task, projectId, status: "todo" })
    onDone()
  }

  const sorted = useMemo(() => [...projects].sort((a, b) => a.name.localeCompare(b.name)), [projects])

  return (
    <form onSubmit={save} className="space-y-4">
      <DialogTitle>Add a task</DialogTitle>
      <DialogDescription>Type it in one line, for example: Send invoice friday !high every month</DialogDescription>
      <div className="space-y-2">
        <Label htmlFor="quick-task">Task</Label>
        <Input id="quick-task" autoFocus autoComplete="off" value={text} onChange={(e) => onTextChange(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="quick-project">Project</Label>
        <Select value={projectId} onValueChange={setPicked} disabled={task.projectId !== undefined}>
          <SelectTrigger id="quick-project">
            <SelectValue placeholder="Pick a project, or type # and its name above" />
          </SelectTrigger>
          <SelectContent>
            {sorted.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
                {businesses.find((b) => b.id === p.businessId) &&
                  ` (${businesses.find((b) => b.id === p.businessId)!.name})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {projects.length === 0 && (
          <p className="text-sm text-muted-foreground">Create a project first. Every task belongs to one.</p>
        )}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-md bg-muted p-3 text-sm" aria-live="polite">
        <dt className="text-muted-foreground">Title</dt>
        <dd className="break-words">{task.title || "Nothing typed yet"}</dd>
        <dt className="text-muted-foreground">Due</dt>
        <dd>{task.dueDate ? format(new Date(task.dueDate), "EEEE, MMM d") : "No date"}</dd>
        <dt className="text-muted-foreground">Priority</dt>
        <dd className="capitalize">{task.priority}</dd>
        {task.repeat && (
          <>
            <dt className="text-muted-foreground">Repeats</dt>
            <dd>{REPEAT_LABELS[task.repeat]}</dd>
          </>
        )}
      </dl>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready}>
          Add task
        </Button>
      </div>
    </form>
  )
}
