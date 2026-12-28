"use client"

import { useState } from "react"
import { Check } from "lucide-react"
import type { Side } from "@/lib/sides"
import { cn } from "@/lib/utils"

interface Company {
  name: string
  side: Side
  work: string
  tasks: { title: string; when: string; order: number }[]
}
// Made-up companies.
const COMPANIES: Company[] = [
  {
    name: "Tidepool",
    side: "portfolio",
    work: "Booking app, live",
    tasks: [{ title: "Fix the broken checkout email", when: "Overdue", order: 0 }],
  },
  {
    name: "Paper Route",
    side: "portfolio",
    work: "Newsletter, building",
    tasks: [{ title: "Write Thursday's issue", when: "Today", order: 2 }],
  },
  {
    name: "Second Shift",
    side: "portfolio",
    work: "Job board, idea",
    tasks: [{ title: "Call three employers", when: "Tomorrow", order: 4 }],
  },
  {
    name: "Harbor Dental",
    side: "client",
    work: "New website, in review",
    tasks: [{ title: "Send the homepage for sign-off", when: "Today", order: 1 }],
  },
  {
    name: "Lindqvist & Co",
    side: "client",
    work: "CRM cleanup, active",
    tasks: [{ title: "Import the March contacts", when: "Today", order: 3 }],
  },
  {
    name: "Northside Gym",
    side: "client",
    work: "Lead follow-up, proposal",
    tasks: [{ title: "Price the follow-up project", when: "Friday", order: 5 }],
  },
]

/** The whole idea in one picture: turn companies on and off and watch the one list change. */
export function TwoSidesDemo() {
  const [off, setOff] = useState<Set<string>>(new Set())
  const [done, setDone] = useState<Set<string>>(new Set())
  const flip = (set: Set<string>, key: string) => {
    const next = new Set(set)
    if (!next.delete(key)) next.add(key)
    return next
  }
  const tasks = COMPANIES.filter((c) => !off.has(c.name))
    .flatMap((c) => c.tasks.map((t) => ({ ...t, company: c.name, side: c.side })))
    .sort((a, b) => a.order - b.order)

  const column = (side: Side, title: string) => (
    <div className={cn("p-5 sm:p-8 lg:pb-14", side === "portfolio" ? "bg-blue-600 lg:pl-16 lg:pr-60" : "bg-emerald-700 lg:pl-60 lg:pr-16")}>
      <h2 className="text-lg font-semibold sm:text-2xl">{title}</h2>
      <ul className="mt-4 space-y-1 sm:mt-6">
        {COMPANIES.filter((c) => c.side === side).map((company) => {
          const on = !off.has(company.name)
          return (
            <li key={company.name}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setOff((prev) => flip(prev, company.name))}
                className={cn(
                  "-mx-2 flex w-full items-start gap-3 rounded-md p-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-white",
                  side === "portfolio" ? "hover:bg-blue-700" : "hover:bg-emerald-800",
                )}
              >
                <span
                  className={cn(
                    "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-white",
                    on && "bg-white",
                    side === "portfolio" ? "text-blue-700" : "text-emerald-800",
                  )}
                >
                  {on && <Check className="h-3 w-3" strokeWidth={4} />}
                </span>
                <span>
                  <span className="block font-medium leading-snug">{company.name}</span>
                  <span className="hidden text-sm sm:block">{company.work}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )

  return (
    <div className="relative">
      <div className="grid grid-cols-2 pb-24 text-white lg:min-h-[32rem] lg:pb-0">
        {column("portfolio", "Companies you own")}
        {column("client", "Companies you work for")}
      </div>
      <section
        aria-label="Example of a combined task list"
        className="relative mx-4 -mt-20 rounded-lg bg-white p-5 text-slate-950 shadow-[0_18px_50px_-12px_rgba(2,20,60,.55)] sm:mx-auto sm:w-[27rem] lg:absolute lg:left-1/2 lg:top-8 lg:mt-0 lg:min-h-[23rem] lg:-translate-x-1/2"
      >
        <h2 className="text-lg font-semibold">What needs you</h2>
        <ul className="mt-3 divide-y">
          {tasks.map((task) => {
            const isDone = done.has(task.title)
            return (
              <li key={task.title}>
                <button
                  type="button"
                  aria-pressed={isDone}
                  onClick={() => setDone((prev) => flip(prev, task.title))}
                  className="flex w-full items-center gap-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-white",
                      task.side === "portfolio" ? "border-blue-600" : "border-emerald-700",
                      isDone && (task.side === "portfolio" ? "bg-blue-600" : "bg-emerald-700"),
                    )}
                  >
                    {isDone && <Check className="h-3 w-3" strokeWidth={4} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm font-medium", isDone && "text-slate-500 line-through")}>
                      {task.title}
                    </span>
                    <span className="block text-sm text-slate-600">{task.company}</span>
                  </span>
                  <span className={cn("text-sm", task.when === "Overdue" && !isDone ? "font-medium text-red-700" : "text-slate-600")}>
                    {task.when}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {tasks.length === 0 && <p className="py-6 text-sm text-slate-600">Turn a company back on to see its work.</p>}
      </section>
    </div>
  )
}
