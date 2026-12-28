"use client"

import { useState } from "react"
import Link from "next/link"
import { RefreshCw } from "lucide-react"
import { ApprovalCard, WorkHistoryRow } from "@/components/agents/approvals"
import { CompanyTeam } from "@/components/agents/company-team"
import { NpaoAgentCard } from "@/components/npao/npao-agent-card"
import { CompanySelect } from "@/components/company-select"
import { Button } from "@/components/ui/button"
import { useAgents } from "@/context/agent-context"
import { useBusinesses } from "@/context/business-context"
import { useCloud } from "@/context/cloud-context"
import { SIDES, SIDE_KEYS, sideOf } from "@/lib/sides"
import { cn } from "@/lib/utils"

const HISTORY_ROWS = 20

export default function AgentsPage() {
  const { agents, work, waiting } = useAgents()
  const { businesses } = useBusinesses()
  const { reload } = useCloud()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [adding, setAdding] = useState("")

  const staffed = businesses.filter((b) => b.id === adding || agents.some((a) => a.businessId === b.id))
  const history = work.filter((w) => w.status !== "waiting")

  return (
    <div className="max-w-5xl space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agent team</h1>
          <p className="text-muted-foreground">Agents pick up the tasks you give them and hand the work back here</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/agents/setup">Backend setup</Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={async () => {
            setIsRefreshing(true)
            await reload()
            setIsRefreshing(false)
          }}
        >
          <RefreshCw className={cn("mr-2 h-4 w-4", isRefreshing && "animate-spin")} />
          Check for new work
        </Button>
      </div>

      {waiting.length > 0 && (
        <section aria-labelledby="approvals">
          <h2 id="approvals" className="mb-3 text-xl font-semibold">
            Waiting for you ({waiting.length})
          </h2>
          <div className="space-y-4">
            {waiting.map((item) => (
              <ApprovalCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      <NpaoAgentCard />

      {SIDE_KEYS.map((side) => {
        const companies = staffed.filter((b) => sideOf(b) === side)
        if (companies.length === 0) return null
        return (
          <section key={side} aria-labelledby={`team-${side}`}>
            <h2 id={`team-${side}`} className="mb-4 flex items-center gap-2 text-xl font-semibold">
              <span className={cn("h-3 w-3 rounded-full", SIDES[side].accent)} />
              {SIDES[side].label}
            </h2>
            <div className="space-y-8">
              {companies.map((company) => (
                <div key={company.id}>
                  <h3 className="mb-2 font-medium">
                    <Link href={`/businesses/${company.id}?tab=team`} className="hover:underline">
                      {company.name}
                    </Link>
                  </h3>
                  <CompanyTeam company={company} />
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <section aria-labelledby="add-team" className="rounded-lg bg-muted/50 p-6">
        <h2 id="add-team" className="font-semibold">
          {agents.length === 0 ? "Give a company its first agents" : "Set up a team for another company"}
        </h2>
        {businesses.length === 0 ? (
          <p className="mt-2 text-sm">
            <Link href="/businesses/new" className="underline">
              Add a company
            </Link>{" "}
            first. Each agent works for one company.
          </p>
        ) : (
          <div className="mt-3 max-w-sm">
            <CompanySelect value={adding} onValueChange={setAdding} />
          </div>
        )}
        <h3 className="mt-6 text-sm font-semibold">How the work gets done</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          <li>Give tasks to agents: open a task and choose who does it.</li>
          <li>
            <Link href="/settings#claude" className="underline">
              Connect Claude in Settings
            </Link>
            , then tell it: &ldquo;Run my Macrum agent team.&rdquo;
          </li>
          <li>Finished work appears on this page. Approve it or send it back with a note.</li>
        </ol>
      </section>

      {history.length > 0 && (
        <section aria-labelledby="history">
          <h2 id="history" className="mb-3 text-xl font-semibold">
            Past work
          </h2>
          <div className="rounded-lg border">
            {history.slice(0, HISTORY_ROWS).map((item) => (
              <WorkHistoryRow key={item.id} item={item} />
            ))}
          </div>
          {history.length > HISTORY_ROWS && (
            <p className="mt-2 text-sm text-muted-foreground">Showing the latest {HISTORY_ROWS}.</p>
          )}
        </section>
      )}
    </div>
  )
}
