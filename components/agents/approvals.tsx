"use client"

import { useState } from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAgents } from "@/context/agent-context"
import { useBusinesses } from "@/context/business-context"
import { useProjects } from "@/context/project-context"
import { MAX_OUTPUT, type Work } from "@/lib/agents"

const STATUS: Record<Work["status"], string> = {
  waiting: "Waiting for you",
  approved: "Approved",
  returned: "Sent back",
  auto: "Finished on Autopilot",
  dismissed: "Dismissed",
}

function useWorkDetails(item: Work) {
  const { agents } = useAgents()
  const { getBusiness } = useBusinesses()
  const { getProject } = useProjects()
  return {
    agent: agents.find((a) => a.id === item.agentId)?.name ?? "Removed agent",
    company: getBusiness(item.businessId)?.name ?? "Removed company",
    project: item.projectId ? getProject(item.projectId) : undefined,
  }
}

/** Work that cannot move until you say so. */
export function ApprovalCard({ item }: { item: Work }) {
  const { approve, sendBack, dismiss } = useAgents()
  const { agent, company, project } = useWorkDetails(item)
  const [output, setOutput] = useState(item.output)
  const [mode, setMode] = useState<"read" | "edit" | "return">("read")
  const [feedback, setFeedback] = useState("")

  return (
    <article className="rounded-lg border">
      <header className="border-b p-4">
        <h3 className="font-semibold">{item.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {agent} for {company}
          {project && (
            <>
              , in{" "}
              <Link href={`/projects/${project.id}`} className="underline underline-offset-2">
                {project.name}
              </Link>
            </>
          )}
          , {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
        </p>
        <p className="mt-3 text-sm">{item.summary}</p>
      </header>
      {mode === "edit" ? (
        <div className="p-4">
          <Textarea
            aria-label="Edit the work"
            rows={14}
            maxLength={MAX_OUTPUT}
            value={output}
            onChange={(e) => setOutput(e.target.value)}
          />
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words p-4 text-sm leading-relaxed" tabIndex={0}>
          {output}
        </div>
      )}
      {mode === "return" && (
        <div className="border-t p-4">
          <label htmlFor={`feedback-${item.id}`} className="text-sm font-medium">
            What should {agent} change?
          </label>
          <Textarea
            id={`feedback-${item.id}`}
            autoFocus
            className="mt-2"
            rows={3}
            maxLength={4000}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
        </div>
      )}
      <footer className="flex flex-wrap gap-2 border-t p-4">
        {mode === "return" ? (
          <>
            <Button size="sm" disabled={!feedback.trim()} onClick={() => void sendBack(item, feedback.trim())}>
              Send back
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode("read")}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              disabled={!output.trim()}
              onClick={() => void approve(item, output === item.output ? undefined : output)}
            >
              {output === item.output ? "Approve" : "Approve with my edits"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode("return")}>
              Revise
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(mode === "edit" ? "read" : "edit")}>
              {mode === "edit" ? "Done editing" : "Edit"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void dismiss(item)}>
              Dismiss
            </Button>
          </>
        )}
      </footer>
    </article>
  )
}

/** Past work, opened one at a time. */
export function WorkHistoryRow({ item }: { item: Work }) {
  const { agent, company } = useWorkDetails(item)
  return (
    <details className="group border-b last:border-0">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-4 text-sm">
        <span className="min-w-0 flex-1 basis-60 font-medium">{item.title}</span>
        <span className="text-muted-foreground">
          {agent}, {company}
        </span>
        <span className="text-muted-foreground">{STATUS[item.status]}</span>
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm">
        {item.feedback && <p>You asked: {item.feedback}</p>}
        <div className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-4 leading-relaxed">
          {item.output}
        </div>
        <Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(item.output)}>
          Copy text
        </Button>
      </div>
    </details>
  )
}
