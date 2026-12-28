"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import * as Dialog from "@radix-ui/react-dialog"
import { Check, ChevronRight, Link2, Trash, X } from "lucide-react"
import { AfterField, PlannedField } from "@/components/tasks/plan-fields"
import { NpaoSelect, TimeSelect } from "@/components/npao/npao-fields"
import { EntityCms } from "@/components/entity-cms"
import { EntityFiles } from "@/components/entity-files"
import { AddRow, DueField, PriorityField, StatusField, TextField, WhoField, TASK_PANEL_EVENT, useOpenTask } from "@/components/tasks/fields"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "@/components/ui/use-toast"
import { useAgents } from "@/context/agent-context"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { useBusinesses } from "@/context/business-context"
import { usePlanner } from "@/context/planner-context"
import { useProjects } from "@/context/project-context"
import { useTasks, type Task } from "@/context/task-context"
import { REPEAT_LABELS, ancestors, descendants, taskTree, type Repeat } from "@/lib/tasks"
import { cn } from "@/lib/utils"

const PLAIN_SELECT =
  "h-8 w-full cursor-pointer appearance-none truncate rounded-md border border-transparent bg-transparent px-2 text-sm hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The task named in the address (?task=...) opens here, on top of whatever page it was clicked on. */
export function TaskPanel() {
  return (
    <Suspense fallback={null}>
      <Panel />
    </Suspense>
  )
}

function Panel() {
  const searchId = useSearchParams().get("task")
  const [id, setId] = useState<string | null>(searchId)
  const { getTaskById } = useTasks()
  const openTask = useOpenTask()
  const task = id ? getTaskById(id) : undefined

  useEffect(() => {
    setId(searchId)
  }, [searchId])

  useEffect(() => {
    const read = () => setId(new URLSearchParams(window.location.search).get("task"))
    const onCustom = (event: Event) => setId((event as CustomEvent<string | null>).detail)
    window.addEventListener("popstate", read)
    window.addEventListener(TASK_PANEL_EVENT, onCustom)
    return () => {
      window.removeEventListener("popstate", read)
      window.removeEventListener(TASK_PANEL_EVENT, onCustom)
    }
  }, [])

  return (
    // Not modal: the list behind stays clickable, so you can go from task to task.
    <Dialog.Root open={Boolean(id)} modal={false} onOpenChange={(open) => !open && openTask(null)}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            // Focus the panel, not its first field, so a phone does not open the keyboard.
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus()
          }}
          onEscapeKeyDown={(e) => {
            // The first Escape only leaves the field you are typing in. The next one closes the panel.
            if ((e.target as HTMLElement).matches("input, textarea")) e.preventDefault()
          }}
          className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l bg-background shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right-8 motion-reduce:animate-none sm:w-[30rem]"
        >
          {task ? (
            <TaskDetail key={task.id} task={task} />
          ) : (
            <div className="p-6">
              <Dialog.Title className="text-lg font-semibold">Task not found</Dialog.Title>
              <p className="mt-2 text-sm text-muted-foreground">It may have been deleted.</p>
              <Button className="mt-4" onClick={() => openTask(null)}>
                Close
              </Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function TaskDetail({ task }: { task: Task }) {
  const { tasks, updateTask, deleteTask } = useTasks()
  const { projects, getProject } = useProjects()
  const { getBusiness } = useBusinesses()
  const { work } = useAgents()
  const { purgeScope } = useEntityWorkspace()
  const { guesses } = usePlanner()
  const openTask = useOpenTask()
  const [confirming, setConfirming] = useState(false)

  const project = getProject(task.projectId)
  const company = project && getBusiness(project.businessId)
  const path = ancestors(tasks, task)
  const parts = [...taskTree(tasks).childrenOf(task.id)].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const partsDone = parts.filter((t) => t.status === "completed").length
  const below = descendants(tasks, task.id).length
  const done = task.status === "completed"
  const guess = guesses.get(task.id)
  const hasOpenParts = parts.some((t) => t.status !== "completed")
  const latestWork = work.find((w) => w.taskId === task.id)
  const crumb = "max-w-[9rem] truncate rounded hover:text-foreground hover:underline"

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast({ title: "Link copied", description: "It opens this task when you are signed in." })
    } catch {
      toast({ title: "Could not copy", description: "Copy the address from your browser instead.", variant: "destructive" })
    }
  }

  return (
    <>
      <Dialog.Title className="sr-only">Task: {task.title}</Dialog.Title>
      <header className="flex items-center gap-1 border-b px-3 py-2">
        <Button
          size="sm"
          variant={done ? "secondary" : "outline"}
          onClick={() => void updateTask(task.id, { status: done ? "todo" : "completed" }, true)}
        >
          <Check className="mr-1.5 h-4 w-4" />
          {done ? "Done. Reopen" : "Mark done"}
        </Button>
        <Button variant="ghost" size="icon" className="ml-auto h-9 w-9" aria-label="Copy link to task" onClick={copyLink}>
          <Link2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Delete task" onClick={() => setConfirming(true)}>
          <Trash className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Close task" onClick={() => openTask(null)}>
          <X className="h-4 w-4" />
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <nav aria-label="Where this task sits" className="flex flex-wrap items-center gap-1 px-2 text-xs text-muted-foreground">
          {company && (
            <Link href={`/businesses/${company.id}`} className={crumb}>
              {company.name}
            </Link>
          )}
          {company && project && <ChevronRight className="h-3 w-3" aria-hidden />}
          {project && (
            <Link href={`/projects/${project.id}`} className={crumb}>
              {project.name}
            </Link>
          )}
          {path.map((parent) => (
            <span key={parent.id} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3" aria-hidden />
              <button type="button" className={crumb} onClick={() => openTask(parent.id)}>
                {parent.title}
              </button>
            </span>
          ))}
        </nav>

        <TextField
          title
          label="Task title"
          value={task.title}
          onSave={(title) => void updateTask(task.id, { title }, true)}
          className={cn("mt-1 text-xl font-semibold leading-snug", done && "text-muted-foreground line-through")}
        />

        <dl className="mt-3 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-y-1 px-2 text-sm">
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <StatusField task={task} />
          </dd>
          <dt className="text-muted-foreground">Who does it</dt>
          <dd>
            <WhoField task={task} className="w-full" />
          </dd>
          <dt className="text-muted-foreground">Due</dt>
          <dd>
            <DueField task={task} />
          </dd>
          <dt className="text-muted-foreground">Priority</dt>
          <dd>
            <PriorityField task={task} className="w-full" />
          </dd>
          {!done && guess && (
            <>
              <dt className="text-muted-foreground">NPAO</dt>
              <dd className="flex items-center gap-2">
                <NpaoSelect
                  label="NPAO category"
                  value={task.npao ?? guess.category}
                  onChange={(npao) => void updateTask(task.id, { npao }, true)}
                  className="border-transparent bg-transparent hover:border-input"
                />
                {!task.npao && (
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" title={guess.why} onClick={() => void updateTask(task.id, { npao: guess.category }, true)}>
                    Guess. Keep it
                  </Button>
                )}
              </dd>
              {!hasOpenParts && !task.agentId && (
                <>
                  <dt className="text-muted-foreground">Time left</dt>
                  <dd className="flex items-center gap-2">
                    <TimeSelect
                      label="Time left"
                      value={task.minutes ?? guess.minutes}
                      onChange={(minutes) => void updateTask(task.id, { minutes }, true)}
                      className="border-transparent bg-transparent hover:border-input"
                    />
                    {!task.minutes && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void updateTask(task.id, { minutes: guess.minutes }, true)}>
                        Guess. Keep it
                      </Button>
                    )}
                  </dd>
                </>
              )}
              <dt className="self-start pt-1.5 text-muted-foreground">Comes after</dt>
              <dd>
                <AfterField task={task} />
              </dd>
              <PlannedField task={task} />
            </>
          )}
          <dt className="text-muted-foreground">Repeats</dt>
          <dd>
            <select
              aria-label="Repeats"
              value={task.repeat ?? ""}
              onChange={(e) => void updateTask(task.id, { repeat: (e.target.value || undefined) as Repeat | undefined }, true)}
              className={PLAIN_SELECT}
            >
              <option value="">Never</option>
              {Object.entries(REPEAT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </dd>
          {path.length === 0 && (
            <>
              <dt className="text-muted-foreground">Project</dt>
              <dd>
                <select
                  aria-label="Project"
                  value={project ? task.projectId : ""}
                  onChange={(e) => void updateTask(task.id, { projectId: e.target.value }, true)}
                  className={PLAIN_SELECT}
                >
                  {!project && <option value="">Pick a project</option>}
                  {[...projects]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </dd>
            </>
          )}
        </dl>

        {latestWork && (
          <p className="mx-2 mt-4 rounded-md bg-blue-50 p-3 text-sm text-blue-950 dark:bg-blue-950 dark:text-blue-50">
            {latestWork.status === "waiting"
              ? "An agent handed in work for this. "
              : latestWork.status === "returned"
                ? "You sent this back to the agent. "
                : "An agent did this. "}
            <Link href="/agents" className="font-medium underline underline-offset-2">
              {latestWork.status === "waiting" ? "Review it" : "See the work"}
            </Link>
          </p>
        )}

        <h3 className="mt-6 px-2 text-sm font-semibold">Details</h3>
        <TextField
          label="Task details"
          placeholder="Add notes, links, or what done looks like. Agents read this."
          value={task.description ?? ""}
          onSave={(description) => void updateTask(task.id, { description }, true)}
          className="mt-1 min-h-[6rem] text-sm leading-relaxed"
        />

        <h3 className="mt-6 px-2 text-sm font-semibold">
          Sub-tasks
          {parts.length > 0 && (
            <span className="ml-2 font-normal text-muted-foreground">
              {partsDone} of {parts.length} done
            </span>
          )}
        </h3>
        <ul className="mt-1 divide-y">
          {parts.map((part) => (
            <li key={part.id} className="flex items-center gap-2 px-2 py-1">
              <Checkbox
                checked={part.status === "completed"}
                onCheckedChange={(on) => void updateTask(part.id, { status: on === true ? "completed" : "todo" }, true)}
                aria-label={`Done: ${part.title}`}
              />
              <button
                type="button"
                onClick={() => openTask(part.id)}
                className={cn(
                  "min-w-0 flex-1 truncate rounded py-1 text-left text-sm hover:underline",
                  part.status === "completed" && "text-muted-foreground line-through",
                )}
              >
                {part.title}
              </button>
              <DueField task={part} className="text-xs" />
            </li>
          ))}
        </ul>
        <AddRow preset={{ projectId: task.projectId, parentId: task.id }} label="Add a sub-task" className="px-2" />

        <h3 className="mt-6 px-2 text-sm font-semibold">Files</h3>
        <div className="mt-2 px-2">
          <EntityFiles entityType="task" entityId={task.id} />
        </div>
        <h3 className="mt-6 px-2 text-sm font-semibold">Pages</h3>
        <div className="mt-2 px-2">
          <EntityCms entityType="task" entityId={task.id} />
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{task.title}&rdquo;
              {below > 0 && ` and ${below === 1 ? "its sub-task" : `its ${below} sub-tasks`}`} will be gone for good.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                openTask(null)
                void purgeScope({ entityType: "task", entityId: task.id })
                void deleteTask(task.id)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
