"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

const PARTS = ["Draft the homepage words", "Choose photos with the client", "Check it on a phone"]

/** A working slice of the app: a company, a project, a task and its sub-tasks. */
export function WorkspaceDemo() {
  const [open, setOpen] = useState(true)
  const [done, setDone] = useState([PARTS[0]])
  const all = done.length === PARTS.length

  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-20 sm:px-8 sm:pt-28 lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-20">
      <div>
        <h2 className="text-balance text-4xl font-bold leading-tight tracking-tight">Company, project, task, sub-task</h2>
        <p className="mt-5 text-lg leading-relaxed text-slate-700">
          Every company sits in the sidebar with its projects inside. Break a task into as many sub-tasks as it needs and
          change dates, status or owner right in the row. Look at it as a list, a board or a calendar.
        </p>
      </div>
      <div className="border border-slate-300 bg-white">
        <p className="flex flex-wrap items-center gap-1.5 border-b border-slate-300 px-4 py-3 text-sm text-slate-600">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden />
          Clients
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          Harbor Dental
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="font-semibold text-slate-950">New website</span>
        </p>
        <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-3">
          <button
            type="button"
            aria-expanded={open}
            aria-label="Sub-tasks of Homepage"
            onClick={() => setOpen(!open)}
            className="flex h-7 w-7 items-center justify-center rounded hover:bg-slate-100"
          >
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          <span className="flex-1 font-semibold">Homepage</span>
          <span className="text-sm text-slate-600" aria-live="polite">
            {done.length} of {PARTS.length} done
          </span>
          <span className={cn("rounded px-2 py-1 text-sm font-medium", all ? "bg-emerald-100 text-emerald-900" : "bg-blue-100 text-blue-900")}>
            {all ? "Ready to finish" : "In progress"}
          </span>
        </div>
        {open && (
          <ul>
            {PARTS.map((part) => {
              const checked = done.includes(part)
              return (
                <li key={part} className="border-b border-slate-200 last:border-b-0">
                  <label className="flex cursor-pointer items-center gap-3 py-3 pl-12 pr-4 hover:bg-slate-50">
                    <Checkbox checked={checked} onCheckedChange={() => setDone(checked ? done.filter((d) => d !== part) : [...done, part])} />
                    <span className={cn(checked && "text-slate-500 line-through")}>{part}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
