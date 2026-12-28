"use client"

import { useState } from "react"
import Link from "next/link"
import { NpaoLetter } from "@/components/npao/npao-fields"
import { NpaoReview } from "@/components/npao/npao-review"
import { Button } from "@/components/ui/button"
import { usePlanner } from "@/context/planner-context"
import { NPAO, formatMinutes } from "@/lib/npao"

/** The one agent that works across every company. It decides the order; the others do the work. */
export function NpaoAgentCard() {
  const { ranked } = usePlanner()
  const [reviewing, setReviewing] = useState(false)
  const guessed = ranked.filter((r) => r.guessed).length

  return (
    <section aria-labelledby="npao-agent" className="rounded-lg border p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 id="npao-agent" className="text-xl font-semibold">
            NPAO agent
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Works across every company. It sorts your tasks, guesses how long each one takes and puts them in your free time so
            you reach your goals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {guessed > 0 && (
            <Button variant="outline" onClick={() => setReviewing(true)}>
              Check {guessed} {guessed === 1 ? "guess" : "guesses"}
            </Button>
          )}
          <Button asChild>
            <Link href="/calendar">Open my time</Link>
          </Button>
        </div>
      </div>
      <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {NPAO.map((c) => {
          const own = ranked.filter((r) => r.category === c.value)
          return (
            <li key={c.value}>
              <p className="flex items-center gap-2 text-sm font-medium">
                <NpaoLetter value={c.value} />
                <span aria-hidden>{c.label}</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {own.length === 0
                  ? "Nothing here"
                  : `${own.length} ${own.length === 1 ? "task" : "tasks"}, ${formatMinutes(own.reduce((sum, r) => sum + r.minutes, 0))}`}
              </p>
            </li>
          )
        })}
      </ul>
      <NpaoReview open={reviewing} onOpenChange={setReviewing} />
    </section>
  )
}
